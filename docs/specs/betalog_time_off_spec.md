# BetaLog — Time off: illness and injury without holding health data

**Written:** 2026-11-22 · Covers **BTL-B162**. Build status is in `BACKLOG.md`, not here.
The Groq question this raised is **BTL-B163**, the health-data basis for what is already synced
is **BTL-B164**; both are summarised in §8.

> Ben, 2026-11-22, back from the flu: *"would it ok to add 'illness / injury start end date into
> health section also. Could be useful data also. Maybe add a common bunch of illnesses and
> injuries (climbing specific). This needs to be restricted as its medical data though. Thoughts?
> Don't wanna add gdpr special type data though."* — answered in chat: anything that says *what
> was wrong* is health data whatever it is called, so the dates sync and the reason stays on the
> phone. Ben: *"Spec it out"*.

---

## 1. The problem

A week in bed with flu looks, to the log, like a week of skipping. The Shameometer reads it
VERY POOR, every scheduled day counts as missed, the weekly streak breaks, and the calendar shows
an empty stretch with nothing to say why. Afterwards there is no record that the gap was illness,
so a slow return (fewer sends, lower grades) has no context either.

What is wanted is two things: **the days are excused**, and **the reason is remembered** — with
a short list of common illnesses and climbing injuries so the reason is a tap, not a sentence.

## 2. The constraint — what counts as health data

UK GDPR Article 9 makes *data concerning health* a special category: processing it needs an
Article 9 condition (for an app like this, explicit consent), a privacy policy that says so, and
in practice a data protection impact assessment. **There is no wording that avoids it.**
*"Flu, 3–10 Nov"*, *"A2 pulley"*, even a bare *"injured"* all say something about a person's
health, and calling the field *status* or *reason* changes nothing.

What does **not** concern health is a date range with no reason: *"not training, 3–10 Nov"*.
People stop training for holidays, work, a house move, a new baby. On its own it reveals nothing
medical. That is the line this spec draws.

| Data | Health data? | Where it lives |
|---|---|---|
| Start and end of a stretch off training | No — no reason given | Synced (`timeOff`), like any log entry |
| Why: illness / injury / holiday / other, and which one | **Yes** for illness and injury | **This device only** (`il_timeOffDetail`) |

Data that never leaves the person's own device is not processed by BetaLog at all — nobody but
them holds it. The same model already exists for the comp draft (`il_compDraft`, *device-local,
not synced*) and the Groq key. *This is a reading of the regulation, not legal advice; a gym
partnership that wants injury data (§9) needs someone qualified to look at it.*

**Considered and rejected:**
- **Sync the reason behind an opt-in.** Works, but means an explicit-consent flow, a privacy
  policy section with an Article 9 condition, deletion and access handling for medical data, and
  a DPIA — for a log only its owner reads. Recorded in §9 as the route if it is ever needed.
- **Dates only, no reason anywhere.** Throws away the part Ben asked for.
- **Free-text notes on time off.** Free text is where real medical detail creeps in (medication,
  diagnoses, a physio's name). The list in §4 plus *Other* covers the useful cases. No note field.

## 3. The model

### 3.1 `TimeOff` — synced

New type in `src/lib/types.js`, held in `BetaLogData.timeOff`, added to `SYNC_KEYS`.

```
@typedef {Object} TimeOff
@property {string}      id
@property {string}      start       — ISO date "YYYY-MM-DD", first day off
@property {string|null} end         — ISO date, last day off (inclusive); null = still off
@property {string}      createdAt   — ISO datetime
@property {string}      updatedAt   — ISO datetime
```

No reason, no type, no note — by design. A test asserts the sync payload's `timeOff` entries carry
exactly these keys (§7, step 1).

### 3.2 `TimeOffDetail` — this device only

A map from `TimeOff.id` to the reason, in `localStorage` under `il_timeOffDetail`. **Not** in
`SYNC_KEYS`, **not** in `mergeFromCloud`, **not** in the public profile, **not** sent to Groq.

```
@typedef {Object} TimeOffDetail
@property {"illness"|"injury"|"holiday"|"other"} reason
@property {string|null} kind        — an id from §4 (illness or injury only), or null
```

Holiday and *other* stay local too, though they are not health data: one rule (*the reason never
leaves the phone*) is easier to explain and to trust than a rule with exceptions, and a synced
`reason` field that is sometimes absent would itself hint at illness.

- **Deleted with the account and on sign-out wipe** — the `il_` prefix already puts it in
  `Storage.clearLocal()`.
- **In Export JSON** (Settings › Data) — the export is a file on the person's own device and is
  how the detail moves to a new phone; Import restores it. The export notice says so.
- **Orphans** — a detail whose `TimeOff` was deleted (here or on another device) is dropped on
  load.

### 3.3 Ongoing time off

`end: null` means *still off*. That is the flu case: you mark it on day two, not after. While an
entry is open:
- every day from `start` to today is off; tomorrow is not, until tomorrow comes;
- Log › Health shows it at the top with **I'm back** (sets `end` to yesterday — the day you
  return is a day you can train) and **Edit**;
- at most one entry can be open at a time.

### 3.4 Rules

- `end >= start`. Ranges may not overlap; saving one that overlaps another is refused with
  *"That overlaps 3–10 Nov"*.
- Sessions logged on an off day are kept and counted as normal. Time off excuses the days, it
  never hides a session — the log describes what happened (data honesty spec).
- Dates are local dates, same as sessions (and subject to BTL-B141 like them).

## 4. The list

Short enough to scan on one screen. Ids are stable; labels can change.

**Illness** (`reason: "illness"`)

| id | Label |
|---|---|
| `cold` | Cold |
| `flu` | Flu |
| `covid` | COVID |
| `stomach` | Stomach bug |
| `chest` | Chest infection |
| `illness-other` | Other illness |

**Injury** (`reason: "injury"`) — grouped by where, as climbers name them

| id | Label |
|---|---|
| `finger-pulley` | Finger pulley (A2 / A4) |
| `finger-other` | Finger — tendon or joint |
| `skin` | Skin — split tip, flapper |
| `wrist` | Wrist |
| `elbow` | Elbow — golfer's or tennis |
| `shoulder` | Shoulder |
| `neck-back` | Neck or back |
| `knee` | Knee — heel hook, drop knee |
| `ankle-foot` | Ankle or foot — falls |
| `injury-other` | Other injury |

**Holiday** and **Other** have no sub-list. A reason is optional throughout: a stretch saved with
no reason is just time off.

## 5. Where it shows, and what it changes

All readings go through one pure module, `lib/timeOff.js`: `offDates(timeOff, todayIso)` → a set
of ISO dates, `isOff(date)`, `offDaysInWeek(weekStart)`, `overlaps(a, b)`, `openEntry(timeOff)`.
No React; safe to import from `stats.js` and `weeklyScore.js`.

### 5.1 Log › Health — the entry point

A third section under Weight and Alcohol: **Time off**.
- Nothing open: a **Mark time off** button and, below it, the last three entries
  (*Flu · 3–10 Nov · 8 days*), each tappable to edit or delete.
- One open: a card at the top of the section — *Off since 15 Nov · Flu · 8 days* —
  with **I'm back** and **Edit**.

**`TimeOffSheet`** (slide-up, the `DrinkLogSheet` pattern):
1. **From** — date, default today.
2. **To** — date, or the **Still off** switch (default on when *From* is today).
3. **Reason** — optional chips: Illness · Injury · Holiday · Other.
4. **Which** — appears for Illness or Injury: the §4 list as chips.
5. Under the reason, always visible, one line:
   **"The reason stays on this phone. It isn't synced, shared with friends or sent to the coach."**
6. Save / Cancel; Delete when editing.

On a device without the detail (the entry came from another phone): the row reads
*Time off · 3–10 Nov* and the sheet's reason shows *"Reason kept on another device"* with the
chips available to set one here.

### 5.2 Shameometer

Off days leave the week the way §3d of the Shameometer spec already handles a part-week: the
training target and the alcohol allowance pro-rate by **available** days (`7 − off days`), and
scheduled days that are off are not due. Alcohol is still counted on off days — being ill does
not excuse drinks, and the allowance pro-rates down with the days.

- A week with **every day off** has no score. The dial shows *Time off* instead of a band; the
  week is **not sealed** (like an empty week, Shameometer spec §8).
- A week with **some days off** scores over the rest, and the card's header adds *· 3 days off*.
- **Sealed weeks are never rescored** (Shameometer spec §8). Time off added after a week sealed
  does not change its record. See §6, question 1.

### 5.3 Schedule

A scheduled day inside time off is not *due*: not missed in the schedule component, not counted
in *Due today*, no *missed* mark on the calendar. `ScheduleNotice` on an off day reads *Time off
today* instead of listing routines.

Push reminders (Route B) are not paused in v1 — the Worker holds a weekly schedule and pausing it
means re-uploading the mirror. §6, question 3.

### 5.4 Weekly streak

`calcWeeklyStreak` counts consecutive weeks with a session. A week that is **entirely** off is
skipped — it neither breaks the streak nor adds to it. A part-off week with no session breaks it
as now. The friend-visible streak follows the same rule, so a friend sees the streak intact and
nothing about why: **no new field reaches the public profile**.

### 5.5 Calendar

Off days get a muted hatched band behind the day (the session dots still draw on top). Tapping
one shows *Time off · Flu* on this device, *Time off* elsewhere.

### 5.6 What it does not change

- **The pyramid, levels, readiness and goals.** They read sends, and time off adds or removes
  none. A slower return shows as it happened. Whether readiness windows should stretch over
  time off is §6, question 2.
- **The alcohol-free streak.** Counts days without drinks, ill or not.
- **History.** Sessions only; time off is not a session and does not appear in the feed.
- **The coach.** Sends nothing about time off in v1, not even the dates — see BTL-B163.

## 6. Open questions for Ben

1. **Sealed weeks.** The flu weeks that prompted this are already sealed VERY POOR. Options:
   leave them (sealing means the record is what you saw at the time) and show *3 days off* beside
   them; or allow one rescore of a sealed week when time off is added for it, marked as such.
   *Recommendation: annotate, don't rescore* — keeps the seal meaning one thing.
2. **Readiness windows.** Pyramid readiness and the fill rate look back 180 days; two weeks off
   costs a little. Stretch the window by the off days? *Recommendation: no, not in v1* — the
   effect is small and stretching makes the reading harder to explain.
3. **Pause push reminders while off?** Needs the app to upload an empty mirror when an entry
   opens and restore it on *I'm back*. *Recommendation: later, if the reminders annoy.*
4. **The two built-in fixed lists in §4** — anything missing that you would actually pick?

## 7. Build order

Each step stops at its branch for Ben's word to merge (CLAUDE.md, *anything new*).

1. **Model and storage.** `types.js`; `timeOff` in `Storage.load()` (default `[]`), `SYNC_KEYS`
   and `mergeFromCloud`; `il_timeOffDetail` read/write, orphan drop, Export/Import;
   `lib/timeOff.js` with tests; **a test that the sync payload and the public profile contain no
   reason or kind**; `hooks/useTimeOff.js` (add, update, end, delete — the hook writes both
   halves).
2. **Log › Health UI.** The section, the open-entry card, `TimeOffSheet`, the §4 list.
3. **Readings.** Shameometer pro-rate and *Time off* dial; schedule not-due; weekly streak skip;
   calendar band. `weeklyScore.js` and `stats.js` tests for each.
4. **Docs.** The guide (*Log › Health*); `public/privacy.html` and the privacy spec —
   *dates you mark as time off* in what is stored, and the reason named as kept on the device;
   the data model spec; this spec's §6 answers.

## 8. Related rows this raised

- **BTL-B163 — the coach sends health data to Groq.** `buildContext` (`lib/coach.js`) sends
  weight and a computed BMI, and session notes, which are free text and can say *"tweaked my
  pulley"*. Weight is health data, and Groq is a third party outside the UK. The coach is already
  consent-based (you add a key), but the consent is not *explicit* about health data.
- **BTL-B164 — no Article 9 condition for what is already synced.** The health log (weight,
  drinks) is in `SYNC_KEYS` and Firestore; the privacy policy gives *contract performance* as the
  basis for the account's data, which is an Article 6 basis only. Special category data needs an
  Article 9 condition as well. This spec keeps time off out of that gap; it does not close it.

## 9. If injury data ever has to sync

A gym partner or a physio view would need the reason in the cloud. That is the route this spec
rejected for now, and it would need, at least: an explicit-consent switch (off by default, with
the wording stating it is health data), the Article 9 condition in the privacy policy, a DPIA,
the reason in its own document so it can be deleted or withheld separately, rules that keep it
out of friend and admin reads, and — for a gym — a data processing agreement. The model above
does not block it: `TimeOffDetail` would move from `localStorage` to that document.
