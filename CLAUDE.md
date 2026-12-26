# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What This Is

**BetaLog** is a climbing training PWA — logs boulder, lead, top rope, gym, and hangboard sessions; tracks grade progression; runs hangboard timers; provides an AI coach via Groq or Claude (the user's choice and key); syncs data via Firebase; and has a friends system with climbing level comparison. Live at `betalog.co.uk` (Cloudflare Pages).

## Active Codebase

**The React app in `betalog-react/` is the active codebase.** All development happens here.

The vanilla `index.html` in the repo root is legacy — it was the original app but is no longer actively developed. Do not modify it unless explicitly asked.

## Tech Stack

- **React 19** + **Vite** + **Tailwind v4**
- **Firebase** — Auth (Google + email/password) + Firestore (cloud sync, friends)
- **Groq API** or **Claude API** (`@anthropic-ai/sdk`, loaded on first use) — AI coach, the user's choice in Settings and their own key
- **Cloudflare Pages** — hosting, auto-deploys from `main`
- **Vitest** — unit tests for the pure functions in `src/lib` (`npm test`). ESLint is configured (`npm run lint`). No CI pipeline — run them locally before merging.

## Development

```
cd betalog-react
npm run dev          # Vite dev server, hot reload
npm run build        # Production build (run before committing to check for errors)
npm test             # Vitest unit tests (src/lib/__tests__)
```

See `docs/guides/betalog_sdlc.md` for the full dev → test → deploy workflow.

## Branches

Work flows in one direction: **feature branch → `main`**.

- **`main`** — production, and the only long-lived branch. Every push auto-deploys to betalog.co.uk via Cloudflare Pages, so **a merge into `main` is a live release**. Nothing is committed here directly.
- **Feature branches** — where the work happens. Short-lived, branched off `main`, one per piece of work. Cloudflare builds a preview deploy for every branch, so a change can be checked on a real URL before it is released. Cloud sessions (Claude Code on the web) get a `claude/<description>` branch automatically; on the laptop, name it however you like. Delete the branch once merged.

**Never commit or develop directly on `main`.** Build the change on a feature branch, verify it on that branch's preview deploy, then merge. Because the merge *is* the release, the pre-merge checklist in `docs/guides/betalog_sdlc.md` is the gate — `npm run build`, `npm test` and `npm run lint` must pass, the change must be verified running, **and `BACKLOG.md` must be updated in the same commit** — close the row you finished, open a row for anything you found and are not fixing. **If the change makes a spec's status line wrong, fix that too, in the same commit.** A spec saying *specced, not built* about something that shipped is the same drift that put six wrong claims into these docs on 2026-09-12; the cheapest time to catch it is while you still know what you changed.

**The version number is the milestone number.** `package.json` `version` (shown in Settings as *Version*) is bumped **only when a `DEVLOG.md` milestone entry lands** — minor for a milestone, major when the product changes shape — never per release; the cache name already counts releases and the build hash already identifies the deploy. `npm version <x.y.z> --no-git-tag-version` in `betalog-react/`, in the same commit as the DEVLOG entry. It sat at 0.0.0 from the rewrite until 2026-09-13, which is the drift this rule exists to stop. 1.0.0 is *the grade pyramid is finished*.

### When to merge without asking

A merge into `main` is a live release, so the decision to merge is not automatic. Two cases:

- **Something is broken → fix it and merge.** No need to ask. This covers anything already failing or
  wrong in production: a dead API call, a miscounted figure, a control that renders blank, a crash.
  Restoring intended behaviour is not a change to the product. Verify it (build, tests, lint, and the
  running app where it is user-visible), merge, and say what shipped.
- **Anything new, or any change to a screen that already works → stop at the branch.** Build it,
  verify it, push the branch, then present it and *wait for an explicit instruction to merge*. This
  covers new features, restructures, moved or renamed UI, and refactors with any visible effect —
  even when a spec already sanctions them. Approval to *start* work is not approval to release it.

Documentation-only changes follow the first case. When it is genuinely unclear which side something
falls on, ask — the cost of asking is one message, the cost of an unwanted release is a live change
nobody chose.

**Retired branches** — `preprod`, `betalog-react` and `betalog-dev`. Don't check them out or push to them. A three-stage `feature → preprod → main` flow was documented on 2026-08-10 and never once used; it was dropped on 2026-08-20 in favour of the two-stage flow that had been the real practice all along. The reasoning is recorded in the SDLC guide.

## File Structure

```
betalog-react/                 The active React app
  src/
    App.jsx                    Root component, auth, data context, routes
    main.jsx                   Entry point, service worker registration
    lib/
      firebase.js              Firebase config
      googleSignIn.js          Google sign-in: which authDomain, popup or redirect, the redirect note (pure)
      storage.js               All localStorage + Firestore access
      stats.js                 Shared pure functions: grade stats, streaks, levels, public profile
      dates.js                 localIso / localToday — an ISO day is the device's local day, never toISOString's UTC one (pure)
      pyramid.js               Grade pyramid model — tiers, readiness, base/working/project
      gradeWindow.js           Which grades the climb logger offers first — around the base and best (pure)
      goals.js                 The one reader for "what grade you are" (currentReading) + goal progress
      hangTimer.js             Hangboard timer state machine + which cue sounds at which second (pure)
      widgetOrder.js           The Dashboard's widget order — climbing first until the athlete drags one (pure)
      appUpdate.js             New versions — finds them, reloads if the app is untouched, else offers the Update button
      recap.js                 What a finished climb session changed in the log — the recap's lines (pure)
      competition.js           Competitions — scoring, the card reducer, the climbs a card implies (pure)
      sessions.js              Readings of a session — History's climb summary line, today's session to continue (pure)
      venues.js                Where you climbed — the walls table (walls.json), the athlete's own places from the log, what the picker offers, the tidy-up list (pure)
      walls.json               The walls table: id, name, city, position, other spellings — curated by hand
      layers.js                How many sheets, dialogs or timers are on screen (counted by ui/Layer), and whether a hang is holding the page
      mood.js                  Mood — the 1–5 scale, the day that starts at 04:00, when the daily question may be asked (pure)
      offPeriods.js            Off periods — ill / injured / away / deload stretches the athlete marks; illness detail kept on the device (pure)
      coach.js                 AI coach — personas, the context sent (incl. the longer view), Groq and Claude calls
      adherence.js             Which scheduled routines were done, on the day they were due (pure)
      weeklyScore.js           The weekly Shameometer score (pure)
      weekLog.js               Sealed week scores — why they are stored, when a week seals (pure)
      reminders.js, pushSchedule.js   Reminder times on schedule entries; when a push is due (pure; the push Worker imports the second)
      push.js                  Web push client — talks to the betalog-push Worker
      calendarFeed.js          What is left of the calendar feed: revoking one a device still has
      goalScore.js, gradeGoalScore.js, weightGoalScore.js, weightRate.js   How achievable a goal is, and the safe rate for weight (pure)
      pyramidForecast.js       When the base is likely to be built (pure)
      barChart.js, trendChart.js   Chart geometry — totals per bucket, and a level over time (pure)
      widgetWindow.js, widgetCollapse.js   A widget's timeframe and collapse state (pure)
      cardioPace.js            Is this pace possible — the cardio logger's check (pure)
      climbCsv.js              The Climbs CSV export (pure)
      gripDiagram.js           The hangboard grip drawing, as SVG (pure)
      compPoster.js, compUi.js The comp's A4 poster as a PDF; small shared bits for the /comp pages
      sessionFeel.js           The 1–5 feel and the save button's words (pure)
      accountDeletion.js       Deleting an account — the order things go in
      authMessages.js          Sign-in errors in plain words (pure)
      buildInfo.js             Which build and cache is running (Settings › Build)
      utils.js                 cn, the display font, small date helpers
      types.js                 JSDoc typedefs for all data shapes
      defaultExercises.js      100 seeded exercises
      defaultRoutines.js       Seeded routines: 3 hangboard, 2 training (the 12 climbing routines were retired; their ids stay so load can purge them)
    hooks/
      useSessions.js           Session CRUD
      useExercises.js          Exercise CRUD + seeding
      useRoutines.js           Routine CRUD
      useProfile.js            Athlete profile read/write
      useWeightLog.js          Weight log CRUD
      useSchedule.js           Training schedule
      useFriends.js            Friend codes, add/remove, profile fetching
      useGoals.js              Goal CRUD + auto-achieve
      useDrinkLog.js           Drink log CRUD
      useWeekScores.js         Sealed weekly Shameometer scores
      usePush.js               Web push subscription (Route B)
      useHangRoutines.js       Hangboard routine CRUD
      useWidgetWindow.js       Per-widget timeframe, persisted in the profile
      useWakeLock.js           Screen Wake Lock while a timed activity runs
      useCompetitions.js       Competitions — the account's list, the draft, enter/act, one comp live (useComp)
      useCoachKey.js           The coach this device can use now — empty until its key is accepted; marks a refused key
      useSessionCoach.js       Ask the coach about one climb session; the answer, kept on the device
      useVenues.js             Where you climbed — the athlete's own list from the log; the tidy-up list's relink and rename
      useGeolocation.js        One position fix on request
      useDiscardGuard.js       Asks before a sheet throws away what was typed
      useNow.js                The time, re-read every 30 s, for countdowns
      useViewportSettle.js     Puts the window back after the iOS keyboard closes
      useOffPeriods.js         Off periods CRUD (Log › Health)
      useMood.js               Mood log and its daily question — device-local, written with setLocalData so it never marks the log unsynced
    pages/
      Dashboard.jsx            The Today card (open, due, the week in a line), then the widgets, climbing first
      Log.jsx                  Session logging (Train/Climb/Hang/Cardio/Health modes)
      History.jsx              Date-grouped session feed
      Plan.jsx                 Tabs: Goals, Schedule, Routines, Exercises (opens on Goals)
      Coach.jsx                AI coach with 4 personas
      comp/                    Competitions (BetaComp) — their own shell under /comp: CompLayout, CompsHome,
                               CompEditor, CompDetails, CompScorecard, CompBoard, CompManage
      Admin.jsx                The owner's admin view
    components/
      layout/Nav.jsx           Bottom nav (mobile) + top nav (desktop)
      dashboard/               Widget cards, WidgetShell (collapse), WidgetPicker (edit mode)
      auth/                    LoginScreen, NamePrompt
      comps/QrCode.jsx         The join code as a QR
      PushSync.jsx             Keeps the push Worker's copy of the schedule current
      layout/SettingsSheet.jsx Settings; VenuesSheet (Locations) and DeleteAccountSheet open from it
      layout/HelpSheet.jsx     Help sheet — the guide and the feedback widget, from the HELP chip
      friends/FriendsScreen.jsx Friends — the boards, a friend's page, Manage (code, add)
      mood/                    MoodScale (the five buttons), MoodPrompt (the daily question, full screen)
      log/                     GymLogSheet, ClimbLogger, VenuePicker (the location field, both loggers and the comp editor), HangboardTimer, etc.
      routines/                RoutineModal, HangRoutineModal, ScheduleCard
      schedule/PushReminders.jsx   Web push setup (Plan > Schedule)
      goals/GoalsSection.jsx   Goals — the whole of Plan > Goals
      exercises/               ExerciseModal
      ui/                      NumericStepper, shared components
  public/
    manifest.json              PWA manifest
    sw.js                      Service worker
    help.html                  The guide — every screen in plain words (static, public)
    pyramid.html               The explainer — grades, levels, pyramid, goals, dots, forecast (static, public)
    comps.html                 The competitions guide for centres, its screenshots in comps/ (static, public)
    privacy.html               The privacy page and policy — the live copy (static, public)
    icon.svg                   App icon
  firestore.rules              Firestore security rules (deploy via Firebase CLI)
  scripts/                     check-firestore-rules.mjs (friend codes), fetch-walls.mjs (wall data from OpenStreetMap)
  rules/                       Firestore rules tests — `npm run test:rules`, needs the emulator (Java)
  dev/                         Verification harness — the app with Firebase faked (dev/README.md); not shipped
  firebase.json                Firebase CLI config
  .firebaserc                  Firebase project link (betalog-340b3)

functions/                     Cloudflare Pages Functions — built with the site from `main`
  comp/[[path]].js             Link preview for /comp links: swaps the og: tags for the comp card
  __/auth/[[path]].js          Firebase's sign-in handler on our own origin (proxy to firebaseapp.com) — Google sign-in in the installed app

workers/                       Cloudflare Workers — deployed separately via wrangler,
  betalog-calendar/            NOT by a Cloudflare Pages build. Served the .ics feed (Route A) — removed from the app 2026-10-11, undeploy is BTL-B151
  betalog-push/                Web push sender, KV + cron trigger (Route B)

index.html                     LEGACY — vanilla app, no longer actively developed
DEVLOG.md                      Milestone tracker (read this first in any new session)
logs/YYYY-MM-DD.md             Daily work logs
docs/
  specs/                       Data models, feature specs, migration specs
  guides/                      SDLC, deployment, Firebase setup
  strategy/                    Vision, partner overview
  archive/                     Obsolete docs (vanilla-era)
```

## Architecture

### Data Flow

`Storage.load()` reads all localStorage keys with migration on load → `DataContext` provides `{ data, setData }` to all components → hooks (`useSessions`, `useExercises`, etc.) wrap `setData` with domain logic → every `setData` call also triggers `Storage.syncToFirestore(userId)` in the background.

### Key Patterns

- **ES5 style** in most files: `var`, `function(){}`, `Object.assign`. Match this in new code.
- **Slide-up sheets** for modals (SettingsSheet, FriendsScreen, GymLogSheet pattern): fixed overlay + white rounded panel from bottom.
- **Hooks own domain logic**: each `use*.js` hook manages one data type. Components call hook methods, never touch Storage directly.
- **`stats.js` is pure**: no React imports. Safe to use from `storage.js` without circular dependencies.

### Firebase

- Project: `betalog-340b3` (Spark/free plan, europe-west2)
- Auth: Google sign-in + email/password
- Firestore: `users/{userId}` for main data, `users/{userId}/public/profile` for friend-visible data, `friendCodes/{code}` for friend code lookups
- Rules deployed via: `cd betalog-react && firebase deploy --only firestore:rules`

## Backlog, dev log and daily logs

**Status lives in exactly one file: `BACKLOG.md`.** Everywhere else — this file, the doc index
below, every spec — describes what a thing *is*, never what state it is in. A spec says what it
specifies; whether it is built is a backlog row or a DEVLOG entry. That rule is the
[Benjuicey Apps backlog standard](https://github.com/BenjuiceMcJuice/Benjuicey-apps/blob/main/docs/backlog-standard.md),
and it was written after an audit here on 2026-09-12 found six standing claims wrong at once,
two of them hiding live problems — all six caused by one fact being written in three places.

| File | Answers |
|---|---|
| `BACKLOG.md` | What is still outstanding, who can do it, what it is blocked on |
| `DEVLOG.md` | What happened and why — narrative, newest first, never a to-do list |
| `logs/YYYY-MM-DD.md` | What happened today, in detail |

Three-tier logging system:

**`DEVLOG.md`** — milestone tracker. One entry per completed step/feature. Read this at the start of a new session.

**`logs/YYYY-MM-DD.md`** — daily work log. Granular: what was built, files changed, key decisions.

Rules:
- Update today's log file **as you go** — after each meaningful change, not at the end of the session
- Create the log file at the start of the day's work if it doesn't exist yet
- Only update `DEVLOG.md` when a milestone is complete
- At the start of any new session, read `DEVLOG.md` first, then the most recent log file

## Documentation Index

*Purpose only — build status is not recorded here, it is in `BACKLOG.md`.*

| File | Status | Purpose |
|---|---|---|
| `BACKLOG.md` | **CURRENT** | Everything outstanding — read first in any session |
| `DEVLOG.md` | **CURRENT** | What happened and why — read second |
| `docs/guides/betalog_sdlc.md` | **CURRENT** | Dev → test → deploy workflow |
| `docs/guides/betalog_deployment.md` | **CURRENT** | Cloudflare Pages setup and deployment guide |
| `docs/guides/betalog_firebase_setup.md` | **CURRENT** | Firebase project setup steps |
| `docs/guides/codebase_health.md` | **HISTORICAL** | The May 2026 code audit, kept for its reasoning |
| `docs/strategy/betalog_vision.md` | **CURRENT** | Product strategy, gym partnership model, feature roadmap |
| `docs/strategy/betalog_partner_overview.md` | **CURRENT** | Gym partner sales/positioning doc |
| `docs/specs/betalog_data_model.md` | **CURRENT** | Canonical data schema for all types |
| `docs/specs/betalog_goals_spec.md` | **CURRENT** | Goals — built, the whole of Plan > Goals |
| `docs/specs/betalog_data_honesty_spec.md` | **CURRENT** | What the app may claim from a log — describes the log, never the climber. A copy/readout standard, sharpest for coach-facing views. No code |
| `docs/specs/betalog_grade_pyramid_spec.md` | **CURRENT** | Grade pyramid — the model that replaces the single consistent-grade reading. §9a is the build order, §9b the open questions |
| `docs/specs/betalog_health_log_spec.md` | **CURRENT** | Health log — built, weight + alcohol on Log > Health |
| `docs/specs/betalog_illness_detail_spec.md` | **CURRENT** | Illness detail on an Ill off period — what it was, how it hit, the note — kept on the device, never in Firestore |
| `docs/specs/betalog_mood_log_spec.md` | **CURRENT** | Mood log — one score a day on Log > Health, the optional daily question, kept on the device |
| `docs/specs/betalog_cardio_spec.md` | **CURRENT** | Cardio sessions — built, Log > Cardio |
| `docs/specs/betalog-calorie-tracking-spec.md` | **CURRENT** | MET-based cardio calorie estimates — built |
| `docs/specs/betalog_reminders_spec.md` | **CURRENT** | Schedule reminders — Route B (web push) and how it deploys; Route A (calendar feed) was built, then removed on 2026-10-11 |
| `docs/specs/betalog-custom-cardio-idea.md` | **IDEA** | Custom cardio activity types — not specced out |
| `docs/specs/betalog_default_routines.md` | **CURRENT** | The built-in routines — three hangboard, two training |
| `docs/specs/data_migration.md` | **CURRENT** | localStorage migration spec (vanilla → React) |
| `docs/specs/betalog_privacy_spec.md` | **CURRENT** | Privacy policy spec + draft copy |
| `docs/specs/betalog_help_and_feedback_spec.md` | **CURRENT** | Help button in the header, the Help sheet, the `/help.html` guide and how feedback is reached |
| `docs/specs/betalog_activity_help_spec.md` | **SUPERSEDED** | March 2026 help/feedback/activity spec — Part 1 became Cardio, Parts 2–3 replaced by the help & feedback spec |
| `docs/specs/betalog_widget_system_spec.md` | **CURRENT** | Dashboard widget consistency — anatomy, timeframes, charts, calendar |
| `docs/specs/betalog_shameometer_spec.md` | **CURRENT** | Weekly Shameometer dial — training + schedule + alcohol score, plus the sealed week log |
| `docs/specs/betalog_ia_declutter_spec.md` | **CURRENT** | IA declutter — the Plan tab structure and where each widget lives |
| `docs/specs/betalog_competitions_spec.md` | **CURRENT** | Bouldering competitions — organiser, scoresheet, join code, goes/zone/top card that is a session in the log, leaderboard, voids, grade reveal at close. §11 is the build order, §12 the decisions |
| `docs/specs/betalog_walls_spec.md` | **CURRENT** | Walls — a table the app ships with (`walls.json`), your own places as private text, the picker over both, sourcing from OpenStreetMap (§5), what it removes (§4.3), why (§9) |
| `docs/specs/betalog_venues_spec.md` | **SUPERSEDED** | The shared venue registry of 2026-09-29 — built, then superseded the same evening by the walls spec, which says what survives (§9.8) |
| `docs/specs/betalog_venue_manager_spec.md` | **CURRENT** | The venue manager — Settings › Venues (becoming *Locations*): every place in the log with its status, *This is …* to link a name to a wall, rename, move. §7's admin layer is superseded by the walls spec |
| `docs/specs/betalog_logging_as_you_go_spec.md` | **CURRENT** | Logging as you go — the *Continue today's session* card on Log and saving the climb session on every tap. No pending state. §5 is the build order, §6 the open questions |
| `docs/specs/betalog_simpler_to_use_spec.md` | **CURRENT** | Simpler to use — faster climb logging, a recap on Done, the Dashboard order, loggers that start from last time, History filters, the first session, then five extras. §2 is the faults found first, §11 the order, §12 the open questions |
| `docs/archive/betalog_technical.md` | **OBSOLETE** | Describes vanilla app architecture (v4.3). Superseded by this file. |
| `docs/guides/betalog_react_setup.md` | **OBSOLETE** | Initial React scaffold guide. Project has evolved past this. |
| `docs/guides/betalog_pwa.md` | **OBSOLETE** | PWA setup notes — PWA is now implemented in betalog-react/public/. |
| `docs/specs/step3_gym_session_logging.md` | **OBSOLETE** | Completed step spec. Implementation is in the code. |

## Gotchas

- **Firebase config is in source code** (`src/lib/firebase.js`). This is intentional — Firebase client keys are public by design. Security is enforced by Firestore rules, not key secrecy.
- **`stats.js` must not import from React components or hooks** — it's imported by `storage.js` which is imported by hooks. Circular dependency if this rule is broken.
- **Friend codes are time-boxed** (24h). Format: `BL-XXXXX-DDMMYY`. Old permanent codes show as expired.
- **Service worker** (`public/sw.js`) uses cache-first for app assets, network-first for API calls. Hard refresh (Ctrl+Shift+R) bypasses it during testing.
