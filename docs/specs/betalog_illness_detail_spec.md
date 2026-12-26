# Illness detail — what it was, kept on the device

*What it specifies: a light extra layer on the off periods card (Log › Health) that records what
an illness was and how hard it hit, stored on the device only. Build status is in `BACKLOG.md`
(BTL-B174). The decisions are in §8.*

---

## 1. Why

Off periods (health log spec, *Off periods*; data-honesty spec §3.6) let the athlete say a gap was
**Ill**, **Injured**, **Away** or **Deload**. That is enough to stop the coach reading a gap as
dropping off. It is not enough to say *how* the gap should be read: a head cold you climbed through
and a week of flu are both "Ill".

The only place to say more today is the note, and the note is synced to Firestore with the rest of
the period. Its placeholder even suggests it: *"e.g. a cold, sore wrist"*. So the app currently
invites health details into the cloud copy of the log.

Under UK GDPR, health data is special category data (Article 9). The app does not need it in the
cloud to work. The fact of a break does need to be in the cloud, because every device and every
coach call has to see that the gap was explained. What the illness was does not. So the split is:

| Where | What |
|---|---|
| **Firestore** (synced, as today) | `{ id, kind: 'ill', start, end, createdAt }`, meaning *there was an illness, these dates* |
| **This device only** | what it was, how hard it hit, and the note. The same goes for the note of an **Injured** period (§8, Q1) |

## 2. What the athlete sees

The off periods form, after **Ill** is picked, grows two optional rows. Nothing is required: **Ill**
plus dates still saves, as it does now.

**What was it** — one chip, optional:
`Cold` · `Flu / fever` · `COVID` · `Stomach` · `Chest` · `Other`

**How it hit** — one chip, optional:
`Trained through it` · `Couldn't train`

The note stays where it is, but for an Ill period it is stored with the details (§3), so its
placeholder becomes *"Note (optional), kept on this phone"*. One line of small grey copy under the
rows says *Details stay on this device; other devices see "Ill" and the dates.*

**In the list**, a period with details reads
*Ill · Flu / fever · couldn't train · 12 Dec – 18 Dec · 7 days*. On a device without them it reads as
today: *Ill 12 Dec – 18 Dec · 7 days*.

**Editing.** A period can be ended or deleted, and any row can be tapped to open the form it was added
with, filled in: kind, dates, details and note, with Save. That covers the usual case of marking it while ill and knowing more later. An Ill row with
no *what* or *how* yet, or an Injured row with no note, says *Add what it was* / *Add a note* under
it.

When the kind changes from Ill or Injured to Away or Deload, whose note is synced, the health note leaves
the field (and comes back if the kind does). Saved that way, the details are deleted from the device.

## 3. Data

A new device-local key, **not** in `SYNC_KEYS`, the same pattern as the push subscription and the
AI keys:

```
il_offPeriodDetails   { [periodId]: IllDetail }

IllDetail = {
  what:  'cold' | 'flu' | 'covid' | 'stomach' | 'chest' | 'other' | null,   // Ill only
  hit:   'through' | 'stopped' | null,                                       // Ill only
  note:  string | null      // 80 chars, as now
}
```

Keyed by the period's id, so the synced period and its local detail join without the period
carrying anything. `Storage.load()` reads it into `data.offPeriodDetails`; `syncToFirestore` never
sees it because it is not a sync key.

- **Pure helpers** in `lib/offPeriods.js`: `ILL_WHAT`, `ILL_HIT`, labels, `describePeriod(p, today,
  detail)` taking the optional detail, `splitLocalNotes(periods, details)` and `hasLocalNotes` for
  §4, `pruneDetails` for orphans.
- **Hook:** `useOffPeriods` gains `details`; `addPeriod` and `editPeriod` put an Ill or Injured note in
  the detail (`splitForm`); `deletePeriod` drops the period's detail too.
- **Orphans** (a period deleted on another device) are pruned only after the cloud merge on sign-in,
  never on a cold load, so a slow sync cannot wipe details for periods that are still arriving.

## 4. The notes already in the cloud

Ill and Injured periods saved since BTL-B173 (2026-12-18) may carry a note in Firestore. On load,
and again inside `mergeFromCloud`, `splitLocalNotes` moves the note of any **Ill** or **Injured**
period into its local detail (unless the detail already has one) and nulls it on the period. When
the cloud copy pulled on sign-in still holds such a note (`Storage.cloudHasLocalNotes`), the app
syncs once straight away, which writes the periods without it and so removes it from the cloud
document. Firestore keeps no old versions of a field. The function is idempotent, so a second
device holding the old cloud copy does the same.

Notes on Away and Deload periods are untouched and stay synced.

## 5. What reads it

**The AI coach** (`lib/coach.js` `offPeriodLines`), on the device that holds the detail:
`- Ill 2026-12-12 to 2026-12-18 (Flu / fever; Couldn't train) — "…note…"`. On a device without it,
the line is as today. The coach is told what it already is told: the period explains the gap; it
describes the log and does not diagnose.

**History and the activity calendar** name what an illness was, on the device that knows; elsewhere they
say *Ill* (health log spec, *Off periods*).

**Nothing else.** No score, streak, Shameometer week or pyramid reading changes because of a detail,
just as none changes for a period today (data-honesty §3.6).

## 6. Backup, export, privacy

- **Export JSON** includes `offPeriodDetails`. It is the athlete's own file and their only backup
  of something that is otherwise on one device. **Import JSON** leaves it as it is, as it already
  leaves off periods.
- **Clearing the browser / a new phone** loses the details, and the dates survive in the cloud. The
  copy in §2 says so in a dozen words; the guide says it in a sentence.
- **Friends** never see off periods or details. The public profile does not read either.
- **Privacy page:** the health-log line says off periods are synced but illness details stay on the
  device. The AI coach line says the details are sent with the off periods when the coach is used on
  that device (§8, Q3).

## 7. Not in this

- Symptoms lists, severity scales, temperatures, medication. One "what" and one "how" is the whole
  of it.
- Injury detail (body part, type). Different shape; its own spec if wanted.
- Excusing ill weeks from the Shameometer or the streak. That is a scoring change and a separate
  decision; worth asking, but not here.

## 8. Decisions

Ben, 2026-12-19, on the four questions below with a recommendation each: *"Yea do what you think."*
So each went the recommended way.

| # | Question | Decided |
|---|---|---|
| Q1 | **Injured too?** An injury note (*"sore wrist"*) is health data just as an illness note is. | The note of an **Injured** period is device-local as well; no injury chips. Away and Deload notes stay synced. |
| Q2 | **The chips.** | `Cold · Flu / fever · COVID · Stomach · Chest · Other` and `Trained through it · Couldn't train`. The second row separates a gap from lighter sessions. |
| Q3 | **Does the coach get the detail?** It goes to Groq or Anthropic on the athlete's own key, only when they use the coach, which is a different thing from storing it in Firebase. | Yes, on the device that holds it, and the privacy page says so. |
| Q4 | **Move the Ill and Injured notes already synced off Firestore** (§4)? | Yes, on load and on the cloud merge, with one sync to write the cloud copy without them. |
