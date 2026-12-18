# Illness detail — what it was, kept on the device

*What it specifies: a light extra layer on the off periods card (Log › Health) that records what
an illness was and how hard it hit, stored on the device only. Build status is in `BACKLOG.md`
(BTL-B174). Decisions still open are in §8.*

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
| **This device only** | what it was, how hard it hit, and the note |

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
*Ill · Flu / fever · couldn't train · 12 – 18 Dec · 7 days*. On a device without them it reads as
today: *Ill 12 Dec – 18 Dec · 7 days*.

**Editing.** Today a period can only be ended or deleted. To add details to an existing Ill period
(the usual case: you mark it when you're ill and know more later), tapping an Ill row opens the same
two chip rows and the note inline, with Save. Dates are not editable there. That stays as it is.

## 3. Data

A new device-local key, **not** in `SYNC_KEYS`, the same pattern as the push subscription and the
AI keys:

```
il_offPeriodDetails   { [periodId]: IllDetail }

IllDetail = {
  what:  'cold' | 'flu' | 'covid' | 'stomach' | 'chest' | 'other' | null,
  hit:   'through' | 'stopped' | null,
  note:  string | null      // 80 chars, as now
}
```

Keyed by the period's id, so the synced period and its local detail join without the period
carrying anything. `Storage.load()` reads it into `data.offPeriodDetails`; `syncToFirestore` never
sees it because it is not a sync key.

- **Pure helpers** in `lib/offPeriods.js`: `ILL_WHAT`, `ILL_HIT`, labels, `describePeriod(p, today,
  detail)` taking the optional detail, and `splitIllNotes(periods, details)` for §4.
- **Hook:** `useOffPeriods` gains `details`, `setDetail(id, detail)`; `deletePeriod` drops the
  period's detail too.
- **Orphans** (a period deleted on another device) are pruned only after the cloud merge on sign-in,
  never on a cold load, so a slow sync cannot wipe details for periods that are still arriving.

## 4. The notes already in the cloud

Ill periods saved since BTL-B173 (2026-12-18) may carry a note in Firestore. On load, and again
after `mergeFromCloud`, `splitIllNotes` moves the note of any **Ill** period into its local detail
(unless the detail already has one) and nulls it on the period. The next sync writes the period
without it, which removes it from the cloud document. Firestore keeps no old versions of a field.
The function is idempotent, so a second device holding the old cloud copy does the same.

Notes on Away and Deload periods are untouched and stay synced. Injured: see §8.

## 5. What reads it

**The AI coach** (`lib/coach.js` `offPeriodLines`), on the device that holds the detail:
`- Ill 2026-12-12 to 2026-12-18 (flu / fever, couldn't train): "…note…"`. On a device without it,
the line is as today. The coach is told what it already is told: the period explains the gap; it
describes the log and does not diagnose.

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
  that device (see §8, Q3).

## 7. Not in this

- Symptoms lists, severity scales, temperatures, medication. One "what" and one "how" is the whole
  of it.
- Injury detail (body part, type). Different shape; its own spec if wanted.
- Excusing ill weeks from the Shameometer or the streak. That is a scoring change and a separate
  decision; worth asking, but not here.
- Showing ill days on the Dashboard calendar or in History.

## 8. Open questions

| # | Question | Recommendation |
|---|---|---|
| Q1 | **Injured too?** An injury note (*"sore wrist"*) is health data on the same footing as an illness note. | Make the note device-local for **Injured** as well, and add no injury chips. Away and Deload notes stay synced. |
| Q2 | **The chips.** Are `Cold · Flu / fever · COVID · Stomach · Chest · Other` and `Trained through it · Couldn't train` the right two rows? | Yes. The second row is the more useful to the coach, because it separates a gap from lighter sessions. |
| Q3 | **Does the coach get the detail?** It goes to Groq or Anthropic on the athlete's own key, transiently, which is a different thing from storing it in Firebase. | Yes, with the privacy page saying so. Without it the coach gets nothing it does not already have. |
| Q4 | **Move today's synced Ill notes off Firestore** (§4)? | Yes. They are at most a day old. |
