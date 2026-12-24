# BetaLog — Data Model

This is the single source of truth for all data structures in BetaLog.
All code — React components, storage adapters, and (future) Firestore rules — must conform to this model.
Update this document when any data structure changes.

The same shapes as JSDoc, which the editor checks against, are in `betalog-react/src/lib/types.js`.

Last updated: 2026-12-24

---

## Storage keys (localStorage)

| Key | Type | Description |
|---|---|---|
| `il_sessions` | Session[] | All logged sessions |
| `il_exercises` | Exercise[] | User's exercise library |
| `il_routines` | Routine[] | Gym and hangboard routines |
| `il_schedule` | Schedule \| null | Weekly training schedule |
| `il_goals` | Goal[] | Climbing, weight and cardio goals |
| `il_drinkLog` | DrinkEntry[] | Drinks logged on Log › Health |
| `il_weekScores` | WeekScore[] | Sealed weekly Shameometer scores |
| `il_compEntries` | CompEntryRef[] | Competitions entered or organised |
| `il_compDraft` | Competition \| null | The competition being set up, until *Open entries* (device-local) |
| `il_weightLog` | WeightEntry[] | Bodyweight log |
| `il_athleteProfile` | AthleteProfile | User profile |
| `il_badges` | string[] | Earned badge IDs — legacy, nothing in the app shows them |
| `il_friendCode`, `il_friendCodeExpires` | string | The current friend code and when it runs out |
| `il_pushSub` | object \| null | This device's push subscription (device-local) |
| `il_locationOn` | string | `1` once the pin has found a position on this device (device-local) |
| `il_ai_persona` | string | The coach last chosen (device-local) |
| `il_coach_tip` | object | Today's coach tip (device-local) |
| `il_unsynced` | object | `{ uid, at }`, set while a change has not reached the cloud (device-local) |
| `il_publicProfileVersion` | string | Which version of the friends profile was last written (device-local) |
| `il_groq_key` | string | User-supplied Groq API key (raw string) |
| `il_claude_key` | string | User-supplied Anthropic (Claude) API key (raw string, device-local) |
| `il_coach_provider` | string | `groq` or `claude` — which AI answers the coach (device-local) |
| `il_claude_model` | string | Claude model id the coach uses (device-local) |
| `il_coach_key_state` | object | `{ groq, claude }`, each `ok`, `bad` or empty for not checked yet. AI shows only on `ok` (device-local) |
| `il_coach_sessions` | object | What the coach said about a session, by session id: `{ comment, next, persona }`. Device-local because the coach is told about illness detail, and an answer can repeat it |
| `il_offPeriods` | OffPeriod[] | Ill / injured / away / deload stretches the athlete marked — `{id, kind, start, end \| null, note \| null, createdAt}`; synced with the log. `note` is always null on Ill and Injured: theirs is in `il_offPeriodDetails` |
| `il_moodLog` | MoodEntry[] | Device-local, never synced: `{ date, score, loggedAt }`, one per day, score 1 Rough to 5 Great; a day starts at 04:00 (mood log spec) |
| `il_moodPrompt` | object | Device-local: `{ on, skipped, remindTime }`, whether to ask for mood each day, the last day it was skipped, and the time of the daily notification or null |
| `il_offPeriodDetails` | {id: OffPeriodDetail} | Device-local, never synced: what an illness was (`what`: cold / flu / covid / stomach / chest / other), how it hit (`hit`: through / stopped), and the note of an Ill or Injured period, by period id. In Export JSON. See the illness detail spec |

In Firestore an account is one document, `users/{userId}`, with a field per synced key. See
*Firestore structure* below.

---

## Session

The central record. One session = one training visit.

```ts
interface Session {
  id:          string          // Date.now().toString() or uuid
  date:        string          // ISO date "YYYY-MM-DD" — when the workout happened (user-editable)
  type:        "gym" | "climb" | "hangboard" | "cardio"
  discipline:  "boulder" | "lead" | "toprope" | null  // set when type === "climb", else null
  routineId:   string | null   // id of the Routine used; null for ad-hoc / exercise-only sessions
  routineName: string | null   // denormalised routine name — survives routine deletion/rename
  difficulty:  1 | 2 | 3 | 4 | 5 | null  // perceived effort, 1=easy 5=max; null on a climb or gym session whose feel was not given (saved as you go, BTL-B76, B154)
  notes:       string          // free text, may be empty string
  location?:   string | null   // climb sessions: where, as text — the wall's name when linked, else the place as typed
  venueId?:    string | null   // climb sessions: the wall `location` names — an id from the walls table (betalog_walls_spec.md); null or absent for a typed place
  exercises:   SessionExercise[]  // populated when type === "gym", else []
  climbs:      Climb[]            // populated when type === "climb", else []
  hangGrips:   HangGrip[]         // populated when type === "hangboard", else []
  // Cardio fields — only set when type === "cardio", all others null/[]
  cardioActivity:     "swim" | "run" | "cycle" | "row" | "walk" | "yoga" | "other" | null
  cardioLabel:        string | null   // custom name when cardioActivity === "other"
  cardioDurationMins: number | null   // minutes; null when the session was not timed
  cardioKcalBasis:    string | null   // 'swim' | 'distance' | 'pace' | 'effort'
  cardioQuantity:     number | null   // distance/lengths logged (optional)
  cardioUnit:         "lengths" | "km" | "miles" | "m" | "laps" | null
  cardioPoolLength:   number | null   // pool length in metres; swim only
  cardioStrokeType:   "breaststroke" | "front_crawl" | "backstroke" | "butterfly" | "general" | null  // swim only
  cardioKcalLow:      number | null   // estimated kcal, lower bound; null when no weight was logged by then
  cardioKcalHigh:     number | null   // estimated kcal, upper bound
  comp?:              CompSessionBlock | null  // set when the session is a competition scorecard; its climbs are worked out from the card
  createdAt:   string          // ISO datetime, set on creation, never changed
  updatedAt:   string          // ISO datetime, bumped on every edit
  endedAt?:    string | null   // climb and gym sessions saved as you go: null while open, ISO when *Done* / *Finish* ended it (BTL-B76, B109, B154). Absent on sessions logged before then — those are never open
}
```

### Session field matrix — what each session type uses

Every session has the same shape. Fields not relevant to a type are set to `null` or `[]`.
This table is the definitive reference for dashboard queries, history display, and edit sheets.

| Field | `gym` | `climb` | `hangboard` | `cardio` | Notes |
|---|---|---|---|---|---|
| `id` | uuid | uuid | uuid | uuid | auto-generated by `useSessions` |
| `date` | YYYY-MM-DD | YYYY-MM-DD | YYYY-MM-DD | YYYY-MM-DD | user-editable via date picker |
| `type` | `"gym"` | `"climb"` | `"hangboard"` | `"cardio"` | immutable after creation |
| `discipline` | `null` | boulder/lead/toprope | `null` | `null` | derived from climbs; `null` if mixed |
| `routineId` | id or `null` | `null` | id or `null` | `null` | `null` for ad-hoc / free hang |
| `routineName` | name or `null` | `null` | name or `null` | `null` | `null` for free hang |
| `difficulty` | 1–5 | 1–5 or null | 1–5 | 1–5 | required, except a climb or gym session may have none until a feel is picked (BTL-B76, B154) |
| `notes` | string | string | string | string | optional, may be `""` |
| `exercises[]` | **populated** | `[]` | `[]` | `[]` | `SessionExercise` objects |
| `climbs[]` | `[]` | **populated** | `[]` | `[]` | `Climb` objects, oldest-first |
| `hangGrips[]` | `[]` | `[]` | **populated** | `[]` | `HangGrip` objects |
| `cardioActivity` | `null` | `null` | `null` | **set** | `"swim"` / `"run"` / `"cycle"` etc. |
| `cardioLabel` | `null` | `null` | `null` | string or `null` | custom name for `"other"` activity |
| `cardioDurationMins` | `null` | `null` | `null` | **set** | minutes; `null` when not timed |
| `cardioKcalBasis` | `null` | `null` | `null` | **set** | which calorie model produced the figure |
| `cardioQuantity` | `null` | `null` | `null` | number or `null` | optional distance/lengths |
| `cardioUnit` | `null` | `null` | `null` | string or `null` | unit for `cardioQuantity` |
| `cardioPoolLength` | `null` | `null` | `null` | number or `null` | pool length (swim only) |
| `createdAt` | ISO datetime | ISO datetime | ISO datetime | ISO datetime | set once by `useSessions.addSession` |
| `updatedAt` | ISO datetime | ISO datetime | ISO datetime | ISO datetime | bumped by `useSessions.updateSession` |

### `date` vs `createdAt` vs `updatedAt`

- **`date`** — the day the workout happened. User-editable (e.g. back-dating yesterday's session). This is what history groups by and what the dashboard reads.
- **`createdAt`** — when the record was first saved. Never changes. Used as a sort tiebreaker when two sessions share the same `date`.
- **`updatedAt`** — last edit timestamp. Bumped automatically by `updateSession()`. Will be used for Firebase sync conflict resolution.

### Migration note
Old sessions used `type: "boulder" | "lead" | "toprope"` directly (no separate
`discipline` field) and `hangProtocol` (single object) instead of `hangGrips` (array).
The storage layer must handle both shapes when reading. When writing, always use the
new shape. A one-time migration function should be run on first load of the React app.

---

## Climb

One climb attempt within a session. Sessions of type `"climb"` contain an array of these.

```ts
interface Climb {
  id:          string          // uuid, unique within session
  grade:       string          // "V4", "6b+", "7a", etc. — raw string as entered
  gradeSystem: "v" | "french" | "yds" | "uk_trad"  // grade scale used
  discipline:  "boulder" | "lead" | "toprope"  // always set — matches parent session discipline for standalone logs
  outcome:     "flashed" | "sent" | "repeat" | "attempt"
  attempts:    number          // number of attempts this session, minimum 1
  location?:   string | null   // copied from the session
  compCode?:      string | null  // the competition this climb came from
  compProblemId?: string | null  // which problem on its scoresheet
  // Gym route link — all null for standalone (non-gym) logs
  routeId:     string | null
  gymId:       string | null
  centreId:    string | null
}
```

### Notes
- `gradeSystem` is derived from discipline in most cases (boulder → "v", lead/toprope → "french")
  but stored explicitly to allow user override (e.g. UK trad, YDS).
- `outcome: "fell"` from the old app is folded into `"attempt"` — use `attempts` count instead.
- `outcome: "project"` (March → 2026-10-09) is folded into `"attempt"` on load too: it meant the same
  as an attempt for every reading, and the button is now **Repeat**.
- `"repeat"` is a clean ascent of a problem already sent. It counts as a climb at the grade (session
  climb count, History's *Best*, the widget bars) and never as a new send: the pyramid, goal evidence,
  *Best* on the level card and the friends profile all read `sent | flashed` only (BTL-B126).
- `attempts` defaults to 1. A flash is always `attempts: 1`.

---

## SessionExercise

One exercise entry within a gym session. Not the library definition — a logged instance.

```ts
interface SessionExercise {
  exerciseId:   string          // reference to Exercise.id in the library
  name:         string          // denormalised from library for display (no join needed)
  trackingType: "reps" | "time" // determines whether set values are rep counts or seconds
  sets:         ExerciseSet[]
}

interface ExerciseSet {
  reps:    number
  weight:  number              // kg, 0 for bodyweight exercises
  rir:     number | null       // Reps in Reserve, null if not tracked
  done:    boolean             // ticked off during the session
}
```

---

## HangGrip

One grip block within a hangboard session. Sessions of type `"hangboard"` contain an
array of these — one entry per grip type/protocol block.

```ts
interface HangGrip {
  id:          string          // uuid
  fingers:     string          // e.g. "4 Finger", "Front 2", "Mono Index"
  gripType:    GripType        // canonical grip type, e.g. "half-crimp"
  grip:        GripType        // legacy alias of gripType — kept for storage compat
  edgeSize:    string          // e.g. "20mm", "Sloper", "Jug", or "" for unspecified
  gripName:    string          // human-readable label, e.g. "4 Finger · Half Crimp · 20mm"
  activeSecs:  number          // hang duration per rep in seconds
  restSecs:    number          // rest between reps in seconds
  setRest:     number          // rest between sets in seconds
  reps:        number
  sets:        number
  weightMode:  "bodyweight" | "added" | "assisted"
  weightKg:    number          // kg added or assisted, 0 if bodyweight
}
```

### HangGrip field reference

| Field | Purpose | Example |
|---|---|---|
| `fingers` | Which fingers are on the edge | `"4 Finger"`, `"Front 2"`, `"Mono Index"` |
| `gripType` | Grip position (canonical) | `"half-crimp"`, `"open-hand"`, `"full-crimp"` |
| `grip` | Legacy alias of `gripType` | Same values — always kept in sync |
| `edgeSize` | Edge depth or hold type | `"20mm"`, `"Sloper"`, `"Jug"`, `""` |
| `gripName` | Display label (derived) | `"4 Finger · Half Crimp · 20mm"` |

### Migration note
Old sessions used `hangProtocol` (single object) with fields `onSecs`/`offSecs` and
`weightDir`/`weightPct`. Map these on read:
- `onSecs` → `activeSecs`
- `offSecs` → `restSecs`
- `weightDir: "added"` + `weight` → `weightMode: "added"`, `weightKg: weight`
- `weightDir: "none"` → `weightMode: "bodyweight"`, `weightKg: 0`
- Wrap the single object in an array as `hangGrips: [proto]`

---

## Exercise (library entry)

The user's reusable exercise definitions. Not tied to any session.

```ts
interface Exercise {
  id:              string
  name:            string
  category:        "chest" | "back" | "shoulders" | "arms" | "legs" | "core" | "mobility" | "cardio" | "other"
  // category = what muscle group it trains — drives the filter chips in the UI
  // chest: pressing movements targeting pecs
  // back: rows, pull-ups, lat work
  // shoulders: overhead press, raises, rear delt isolation
  // arms: bicep/tricep isolation
  // legs: quads, hamstrings, glutes, calves
  // core: abs, obliques, lower back stability
  // mobility: stretching, flexibility, rehab, prehab
  // cardio: heart rate / conditioning work
  // other: catch-all

  movementPattern: "push" | "pull" | "hinge" | "squat" | "carry" | "rotation" | "isometric" | null
  // movementPattern = biomechanical classification — used by AI coach for program balance
  // push: pressing away from body (bench, OHP, dips)
  // pull: pulling toward body (rows, pull-ups, curls)
  // hinge: hip hinge (deadlift, RDL, glute bridge)
  // squat: knee-dominant lower body (squat, lunge, step-up)
  // carry: locomotion under load (farmer carry)
  // rotation: rotational core (cable woodchop, russian twist)
  // isometric: static holds (plank, dead hang, wall sit)
  // null: mobility / rehab work where pattern doesn't apply

  equipment:       "bw" | "db" | "bb" | "kb" | "band" | "cable" | "machine" | "other" | null
  muscles:         string          // e.g. "Lats, biceps, rear delts" — free text
  notes:           string          // coaching notes, may be empty
  ytSearch:        string          // custom YouTube search query; blank = "how to {name} form tutorial"
  isFavourite:     boolean         // pinned to top of exercise list
  trackingType:    "reps" | "time"  // "reps" = rep counter; "time" = countdown timer
  defaultSets:     number
  defaultReps:     number          // used when trackingType === "reps"
  defaultDuration: number          // seconds per set, used when trackingType === "time"
  defaultRest:     number          // seconds between sets
  defaultWeight:   number          // kg offset; 0 = bodyweight, positive = added, negative = assisted
  createdAt:       string          // ISO datetime
  updatedAt:       string          // ISO datetime
}
```

### Migration note
Old exercises used `mp` for movement pattern and `cat` for category. On read:
- `mp` → `movementPattern` (rename). Map `mp: "shoulder"` to the appropriate pattern: `"push"` for pressing movements, `"pull"` for rear-delt/row movements.
- `cat` → `category` (rename + remap): `"bodyweight"` / `"weights"` → derived from `mp`; `"pull"` → `"back"`; `"rehab"` → `"mobility"`.
- Old `cat` values (`"push"`, `"pull"`, `"hinge"`, `"squat"`, `"core"`, `"shoulder"`) do not match new `category` values (`"chest"`, `"back"`, `"shoulders"`, etc.) — migration maps by movement pattern only as a best effort; manual correction may be needed for some exercises.
Default exercises shipped with the app have `id` values prefixed `e` (e.g. `"e46"`).
User-created exercises use `Date.now().toString()` IDs — preserve these.

---

## Routine

A saved workout template. Used for both gym routines and hangboard routines.
Differentiated by the `type` field.

```ts
interface Routine {
  id:        string
  name:      string
  type:      "gym" | "hangboard"
  exercises: RoutineExercise[]   // populated when type === "gym", else []
  grips:     HangGrip[]          // populated when type === "hangboard", else []
  createdAt: string
  updatedAt: string
}

interface RoutineExercise {
  exerciseId:     string           // reference to Exercise.id
  name:           string           // denormalised
  trackingType:   "reps" | "time"  // inherited from Exercise on add
  targetSets:     number
  targetReps:     number           // used when trackingType === "reps"
  targetDuration: number           // seconds per set; used when trackingType === "time"
  targetRest:     number           // seconds between sets
  targetWeight:   number | null    // null = bodyweight or user decides on the day
  order:          number           // 0-indexed display order
}
```

---

## Schedule

The user's weekly training schedule. Stored as an array of up to 3 entries under `il_schedule`.
Managed on Plan › Schedule.

```ts
type Schedule = ScheduleEntry[]  // max 3 entries

interface ScheduleEntry {
  id:          string          // uuid
  routineId:   string          // reference to Routine.id (gym or hangboard), or CLIMB_ENTRY_ID for a climbing session (lib/reminders.js)
  routineName: string          // denormalised for display
  days:        number[]        // 1=Monday … 7=Sunday
  remindTimes?: string[]       // "HH:MM" local, earliest first, up to 4; absent = no reminder
  remindAt?:    string         // legacy single time — still read, never written
  tz?:          string         // IANA zone the times were set in, e.g. "Europe/London"
  remindFrom?:  string         // "YYYY-MM-DD", the first scheduled day; adherence counts nothing before it
}
```

### Migration note
Old format was a singleton `{ routineId, days, updatedAt }`. The `useSchedule` hook
auto-migrates this to the new array format on first read.

---

## WeightEntry

One bodyweight measurement. Created on Log › Health.
Appears inline in the History feed (date-grouped alongside sessions) with edit/delete.

```ts
interface WeightEntry {
  id:     string
  date:   string                 // ISO date "YYYY-MM-DD"
  weight: number                 // kg
  note:   string | null
}
```

---

## AthleteProfile

User profile data. Used by the AI coach and for personalised stats.
Name and height are set in Settings; the coach page sets `goals`.

```ts
interface AthleteProfile {
  name:         string
  heightCm:     number | null
  weightKg:     number | null    // baseline, not the same as weight log
  apeIndex:     number | null    // arm span minus height in cm (not in UI yet)
  climbingSince: string | null   // ISO date (not in UI yet)
  homeGym:      string | null    // free text (not in UI yet)
  goals:        string           // free text
  dashWidgets?:     string[]                  // which Dashboard widgets are shown
  widgetOrder?:     string[]                  // their order
  widgetCollapsed?: { [key: string]: boolean }
  widgetWindow?:    { [key: string]: string } // timeframe per widget, e.g. { cardioStats: "90d" }
  updatedAt:    string
}
```

`venues` is gone (2026-09-29, evening): it held a per-user list with the phone's coordinates
(2026-09-18), then a cache of the shared registry (2026-09-29, morning); the walls table ships
with the app, so there is nothing to cache. The key is dropped on load and on cloud merge
(`migrateProfile`).

### UI scope (current)
The Profile form exposes: `name`, `heightCm`, `weightKg`, `goals`.
The remaining fields (`apeIndex`, `climbingSince`, `homeGym`) are retained in the data model
for future use (e.g. AI coach context) but have no UI input currently.

---

## Goals, drinks, moods, off periods, week scores and competitions

Their shapes are in `src/lib/types.js`, and what each field means is in its own spec:

| Type | Spec |
|---|---|
| `Goal`, `GoalAchievedBy` | `betalog_goals_spec.md`, `betalog_grade_pyramid_spec.md` §8 |
| `DrinkEntry` | `betalog_health_log_spec.md` |
| `MoodEntry`, `MoodPrompt` | `betalog_mood_log_spec.md` |
| `OffPeriod`, `OffPeriodDetail` | `betalog_illness_detail_spec.md` |
| `WeekScore` | `betalog_shameometer_spec.md` |
| `Competition`, `CompEntry`, `CompSessionBlock`, `CompEntryRef` | `betalog_competitions_spec.md` |

---

> **Gym, Centre, CentreStaff and Route below are a design for the gym partnership, not something the app
> stores.** The `gyms/` collection does not exist and `firestore.rules` has no block for it.

## Gym

A climbing gym organisation. May operate multiple centres.

```ts
interface Gym {
  id:        string          // Firestore doc ID
  name:      string          // e.g. "Redpoint"
  logo:      string | null   // URL to logo image (future)
  website:   string | null   // e.g. "https://redpointbristol.co.uk"
  createdAt: string          // ISO datetime
}
```

---

## Centre

A single physical climbing wall within a gym organisation.

```ts
interface Centre {
  id:        string          // Firestore doc ID
  name:      string          // e.g. "Redpoint Bristol"
  address:   string | null   // free text
  createdAt: string          // ISO datetime
}
```

---

## CentreStaff

A user's role at a specific centre. Stored per-user in the staff subcollection.

```ts
interface CentreStaff {
  userId:    string          // Firebase Auth UID (also the doc ID)
  role:      "admin" | "setter"
  name:      string          // display name for the setter dashboard
  addedAt:   string          // ISO datetime
  addedBy:   string          // UID of the admin who granted access
}
```

### Roles

| Role | Permissions |
|---|---|
| `admin` | Full access: manage staff, edit centre info, add/edit/retire routes, view analytics |
| `setter` | Add new routes, edit own routes, retire own routes |

### Notes
- A user can be staff at multiple centres (e.g. a setter who works at two Redpoint locations).
- Admin is the only role that can add/remove other staff members.
- The first admin for a centre is set up manually in Firestore console during onboarding.

---

## Route

A single climbing problem or rope route set on a wall. Routes are never deleted — they are
retired (removed from the active board but preserved in history).

```ts
interface Route {
  id:          string          // Firestore doc ID
  discipline:  "boulder" | "lead" | "toprope"
  grade:       string          // e.g. "V5", "6b+", "7a"
  gradeSystem: "v" | "french"  // derived from discipline (boulder → v, lead/toprope → french)
  colour:      string          // hold colour, e.g. "orange", "blue", "#FF6B35"
  section:     string | null   // wall section name, free text for now (e.g. "Overhang", "Slab")
                               // becomes a section ID reference when wall map is built
  description: string          // optional beta or notes, e.g. "Start matched on the jug"
  setterName:  string          // denormalised display name of the setter
  setterId:    string          // Firebase UID of the setter
  setDate:     string          // ISO date "YYYY-MM-DD" — when the route was set
  retiredDate: string | null   // ISO date when retired, null while active
  status:      "active" | "retired"
  photoUrl:    string | null   // optional photo of starting holds (future — Firebase Storage)
  createdAt:   string          // ISO datetime
  updatedAt:   string          // ISO datetime
}
```

### Route lifecycle
1. Setter creates route → `status: "active"`, `retiredDate: null`
2. Route lives on the board, members log climbs against its `routeId`
3. Setter (or admin) retires route → `status: "retired"`, `retiredDate` set
4. Route disappears from active board but stays in Firestore for historical climb lookups

### Notes
- `section` is free text for the MVP. When the wall map (Phase 3) is built, this becomes
  a reference to a section ID within the wall map's section array. Old routes retain the
  free text value as a display fallback.
- `colour` is free text for the MVP. Gyms with defined circuit colours (e.g. orange = V4-5)
  can configure a colour palette later — for now the setter just types or picks a colour.
- `photoUrl` is null for the MVP. Photo upload requires Firebase Storage (free tier allows
  5GB). Planned for Phase 3.

---

## Climb ↔ Route link

The existing `Climb` type already has fields for route linking:

```ts
// Already defined in Climb interface:
routeId:   string | null   // → gyms/{gymId}/centres/{centreId}/routes/{routeId}
gymId:     string | null   // → gyms/{gymId}
centreId:  string | null   // → gyms/{gymId}/centres/{centreId}
```

When a member logs a climb against a centre route:
- `routeId` = the route's Firestore doc ID
- `gymId` = the gym's Firestore doc ID
- `centreId` = the centre's Firestore doc ID
- `grade`, `gradeSystem`, `discipline` are copied from the route (denormalised)

When a member logs a standalone climb (no centre):
- `routeId`, `gymId`, `centreId` all remain `null`
- Grade and discipline entered manually as today

---

## Firestore structure

### User data (existing)

```
users/
  {userId}/                    One document — full read/write by owner
    sessions, exercises, routines, schedule, weightLog, athleteProfile,
    goals, drinkLog, offPeriods, weekScores, compEntries
    updatedAt: string          ISO datetime of the last sync
    friends: string[]          Array of friend UIDs
    friendCode: string         Current friend code
    friendCodeExpires: string  ISO datetime

    public/
      profile                  PublicProfile — readable by friends
```

### Friend codes (existing)

```
friendCodes/
  {code}/                      e.g. "BL-A3X7K-120426"
    uid: string                Owner's UID
    expiresAt: string          ISO datetime
```

### Competitions

```
competitions/
  {code}                       Competition — the join code is the document id
    private/grades             Grades hidden until the close — organisers only
    entries/{uid}              CompEntry — one card per entrant
```

### Walls — `src/lib/walls.json`, shipped with the app (2026-09-29)

```ts
interface Wall {
  id:      string        // stable slug: "redpoint-bristol" — what session.venueId holds
  name:    string        // "Redpoint Bristol"
  city:    string        // "Bristol"
  lat:     number
  lng:     number
  source?: "manual" | "osm"
  aka?:    string[]      // other spellings people type; a session carrying one is linked on load
}
```

Not a Firestore collection: a JSON file in the repo, curated by hand (`betalog_walls_spec.md`).
The `venues/` collection of the morning's registry was removed the same day; its rules block is
gone from `firestore.rules` (a deploy removes it from the project).

### Gym data (design, not built)

```
gyms/
  {gymId}/                     Gym organisation document
    name, logo, website, createdAt

    centres/
      {centreId}/              Physical climbing wall
        name, address, createdAt

        staff/
          {userId}/            Staff member at this centre
            role, name, addedAt, addedBy

        routes/
          {routeId}/           A problem or route on the wall
            discipline, grade, gradeSystem, colour, section,
            description, setterName, setterId, setDate,
            retiredDate, status, photoUrl, createdAt, updatedAt
```

---

## Firestore rules (gym data — design, not built)

MVP access model — routes are readable by any authenticated user, writable by staff only.

```
gyms/{gymId}
  read:  any authenticated user
  write: false (manual setup in console)

  centres/{centreId}
    read:  any authenticated user
    write: false (manual setup in console)

    staff/{userId}
      read:  the user themselves (to check own role)
      write: false (admin manages via console for MVP; admin UI later)

    routes/{routeId}
      read:  any authenticated user
      write: user must be in staff/ with role "setter" or "admin"
```

### Notes
- Centre and gym docs are created manually in Firestore console during onboarding.
- Staff docs are created manually by the admin (or via a future admin UI).
- Route read is deliberately open — no centre membership required. Lock down later if needed.
- Members never write to gym/centre/route data. Their climbs (with routeId) live on their
  own user doc.

---

## Grade systems reference

| System | Context | Example values |
|---|---|---|
| `"v"` | Bouldering (US) | V0, V1 … V17 |
| `"french"` | Sport / lead / toprope | 5a, 6b+, 7c, 8a |
| `"yds"` | Trad / US sport | 5.9, 5.10a, 5.12d |
| `"uk_trad"` | UK trad | Mod, VD, HVS, E3 |

When displaying grades in charts and comparisons, always filter to a single grade system.
Never sort or compare grades across systems.

---

## ID conventions

| Object | ID format |
|---|---|
| Sessions | `Date.now().toString()` (legacy) or UUID v4 |
| Exercises (default library) | `"e"` prefix + number, e.g. `"e46"` |
| Exercises (user-created) | `Date.now().toString()` |
| Routines | `Date.now().toString()` |
| Climbs | UUID v4 (new) |
| HangGrips | UUID v4 (new) |
| WeightEntries | UUID v4 (new) |

Moving forward, prefer UUID v4 for all new IDs. `Date.now()` IDs are retained for
backwards compatibility with existing data.

---

## Changelog

| Date | Change |
|---|---|
| 2026-03-23 | Initial canonical schema. Resolved type/discipline inconsistency, added discipline to Climb, changed hangboard to grips array, renamed `mp` to `movementPattern`, added `createdAt`/`updatedAt` to all records, defined WeightEntry and AthleteProfile shapes, added migration notes. |
| 2026-03-25 | Added `routineId`/`routineName` to Session. Added session field matrix (gym/climb/hangboard cross-reference). Added `trackingType` to SessionExercise and RoutineExercise. Added `fingers`, `gripType`, `edgeSize` to HangGrip (were in code but missing from schema). Added `targetDuration`/`targetRest` to RoutineExercise. Clarified `date` vs `createdAt` vs `updatedAt` semantics. Noted AthleteProfile UI scope (name/height/weight/goals active; apeIndex/climbingSince/homeGym retained but not in UI). Noted WeightEntry appears in History feed. Evolved Schedule from singleton to array of up to 3 ScheduleEntry objects (routine + days); days now 1=Mon…7=Sun; added `showWeightOnDash` to AthleteProfile. |
| 2026-04-12 | Added Gym, Centre, CentreStaff, and Route data models for gym integration (Phase 2). Defined Firestore structure for `gyms/{gymId}/centres/{centreId}/routes/{routeId}` and `staff/{userId}`. Documented Route lifecycle (active → retired, never deleted). Documented Climb ↔ Route link via existing `routeId`/`gymId`/`centreId` fields. Added MVP Firestore rules for gym data (open read, staff-only write). |
| 2026-05-27 | Added `"cardio"` as a fourth `Session.type`. Added six cardio-specific fields: `cardioActivity`, `cardioLabel`, `cardioDurationMins`, `cardioQuantity`, `cardioUnit`, `cardioPoolLength`. Updated session field matrix with cardio column. Activities: swim / run / cycle / row / walk / yoga / other. |
| 2026-09-29 | Morning: venues became a shared registry (`venues/{venueId}`), `Session.venueId` beside `location`, `AthleteProfile.venues` a cache. Evening: the registry and the cache removed; `Wall` is a row of `src/lib/walls.json` shipped with the app, `Session.venueId` holds a wall id, a typed place stays text, `profile.venues` dropped on load. `Competition.venue.id` is a wall id. Specs: `betalog_walls_spec.md` (current), `betalog_venues_spec.md` (superseded). |
| 2026-12-24 | Brought in step with the app: the storage keys, session, climb, schedule and profile fields added since May, the one-document account, competitions; the gym models marked as a design. |
| 2026-09-12 | `cardioDurationMins` may now be `null` — a session can be logged with a distance and no timing, and calories then come from the distance (`getDistanceKcalRange`). Added `cardioKcalBasis` recording which of the four models produced `cardioKcalLow`/`High`, so a figure can say what it was derived from. |
