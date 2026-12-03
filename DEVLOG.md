# DEVLOG — BetaLog React Rewrite

Milestone tracker for the React rewrite. Updated when a step is complete, not after every file change.
Granular daily work is in `logs/YYYY-MM-DD.md`.

**Things still to do live in [`BACKLOG.md`](BACKLOG.md), not in this file.** Entries here are newest
first and describe work already shipped and why. If you are looking for what to do next, open the
backlog; if you are looking for how something came to be the way it is, you are in the right place.

---

## The app stops looking washed out — 2026-12-03

One evening, four releases, each on Ben's word, all from screenshots of his phone. Version 1.3.0 →
1.4.0. Detail in `logs/2026-12-03.md`; the rows are BTL-B162 to B170.

**How it started.** A Dashboard screenshot with empty space in the climbing cards: *"can we add a
'last climbed' x days ago message?"* (B162 — per discipline, one reader shared with the friend
board). Then *"Any comments on overall text size for the widgets?"* — below the 18px headlines
nearly everything was 10–11px, the most-used grey (`#bbbcc8`) was 1.9:1 on white, and some lines
were in the system font beside Barlow. One scale went into the widgets (B163). Then: *"very very
greyer white on white seems almost bleached"* — white cards on a white page with a 1px pale
border as the only edge. A grey page under white cards fixed the Dashboard (B164).

**The whole app.** *"All the other tabs are the old style … nothing major … match everyone to the
option 1 we just did."* Every screen was screenshotted and reviewed first, then the same rules
went everywhere (B166): the grey page, the soft card shadow, nothing under 11px, no pale grey for
text, dark section headings, one font for list titles, and disabled buttons as a quiet grey rather
than a faded block of colour. The one thing that needed care: the app used `#f4f5f9` as the fill
for tab strips and idle buttons, which disappears on a grey page — tried app-wide first, Log's
tabs and its Flash / Send buttons vanished, so the Dashboard went first and the rest followed with
those fills made white with a border.

**The rules now live in the widget system spec** (*Type scale*, *Page and card surface*), so new
screens start from them. Still Ben's call, from the same review: accent edges on cards (B165),
dark mode (B167, needs colours moved onto tokens first — about 2,100 hex literals), a calmer
History (B168), shorter goal copy (B169), empty states with an action (B170).

---

## A full review, and three releases from it — 2026-10-11

One day: a sweep of every screen, then the first three rounds of what it found, each on its own
branch and each merged on Ben's word. Version 1.2.0 → 1.3.0. The day's detail is in
`logs/2026-10-11.md`; the rows are BTL-B130 to B152.

**The review.** Ben: *"Do a full sweep and review of the app please. Ui / usability /
simplification. Functionality suggestions (can anything be dropped)."* The app was run in the
faked-Firebase harness with a six-month seeded log and with an empty one, every screen
screenshotted at phone width, and five read-only reviews of the code ran in parallel by area,
each checked against the code before anything was reported. The verdict: mechanically sound, the
climbing core good, the problems weight and voice — a climbing log carrying a gym tracker, a
sobriety tracker, a comps platform and an AI coach, several of them louder than the climbing. The
first thing a new account saw was *"10 VERY POOR — A week you would rather not discuss"* over
*"121 months · 3651 days · one year · alcohol-free"*, behind a Settings sheet asking for a name
beside Beep timing. Ben: *"Summarise in terms of prio what to do succinctly"*, then *"Do the p1
things now"*, then *"Then just merge and do the p2 things and also then merge. I trust you."*

**What shipped, in order.**

1. **The first impression and the broken things** (B130–B137). No Shameometer until the log holds
   anything, no alcohol card until a drink is logged, a streak of 0 on an empty log; a one-field
   name prompt instead of the Settings sheet; typing into steppers, an unchanged weigh-in, assisted
   hang weight, schedule entries following a routine's rename and delete, weight and cardio goals
   that completed on save; Export JSON without the reminder tokens.
2. **Cut the noise** (B145–B148). The alcohol card is a day count and the units chart in standard
   chrome, 827 lines down to about 170, its tiers, shimmer and recovery copy gone. The Shameometer
   loses its band legend, per-routine rows and sealed-weeks strip; the weight card's goal block
   moves into the body. The Coach tab and the Coach tip wait for a Groq key. One session-feel
   control, one date row and one save wording across every logger; a new climb session opens on
   the last discipline; the gym, cardio, drink and hang-edit sheets ask before discarding.
3. **The schedule holds climbing; two things go** (B149–B152). *Climbing session* is a schedule
   entry honoured by any climbing that day, for Due today, adherence and the Shameometer alike,
   and a push reminder's tap opens Log on Climb. The calendar feed route is out of the app on
   Ben's word, a published feed revoked once on load; Beep timing is out of Settings. Ben kept the
   exercise library: *"I wanna keep all exercises thanks."*

**Decisions.** Hide the Coach rather than hold a key server-side: no infrastructure, nothing for
most users, Ben keeps it. Push is the one reminder route. The exercise library stays whole. The
comps feature is frozen until the first real comp has run; what to cut is decided after it (B144).
The bugs found and not fixed are rows B138 to B143; the calendar Worker's takedown is B151, Ben's.

**The cost.** Four releases, cache v86 → v89, none seen on a phone: the checks were scripted in
Chromium against the harness (17, 21 and 10 of them) with the tests at 929 and lint at its
13-warning baseline. The guide, the privacy page, two specs, CLAUDE.md and the backlog were kept in
step in the same commits — the review itself had found six places where they had not been.

---

## Where you climbed is a table the app ships with — 2026-09-29

One day, three designs, and the simplest one shipped last. Version 1.1.0 → 1.2.0. The day's
detail is in `logs/2026-09-29.md`; the spec that stands is `docs/specs/betalog_walls_spec.md`.

**What was wrong.** Since 18 September a venue was a string with coordinates hung off it in the
athlete's profile, moved to the phone's position on every save. Ben tested from home, so Redpoint
and Flashpoint walked to his house, and the picker looked random: *"maybe cos I set venues when at
home to test … I'd like it to be either location based or a picker … No dups."*

**What shipped, in order.** In the morning, a shared registry (BTL-B110): a `venues/` collection
anyone signed in could add to and place from the wall, with rules, a geohash query and a profile
cache; then the venue manager (BTL-B60) to tidy old spellings; then a fix so adding never placed
(BTL-B116) after Ben, sat at home, had *Add "Redpoint" as a shared venue here* on screen. Using
it, he asked the right question: *"Would it not be easier to trawl addresses for climbing centres
and rough coordinates and load them into a table?"* — and then: *"I just want it to be super
simple for people. No pins and shared locations etc."*

**What stands (BTL-B117).** A walls table in the repo, `walls.json`: name, city, position, other
spellings. The picker suggests the wall within 300 m on the first visit anywhere in the table,
for everyone, and fills it in when there is one. Typing filters the table. Anything else typed is
the athlete's own place — a crag, a loft wall — kept privately from their own log, no add step.
Old sessions carrying a wall's spelling link themselves on load. Location is asked for on open
once a fix has ever succeeded on the device. Settings › Locations is a tidy-up list: this name is
that wall, rename, move. The registry, its rules, the geohash code and the cache are gone.

**Decisions.** A static table, not a collection: zero reads, offline, nothing to place or
administer, and a commit per new wall is fine while Ben curates it. Position comes from the data,
never from a phone, so no pin can ever be at a house. Nobody adds to the table from the app; a
missing wall is feedback. Spellings meet walls through a list a person maintains, not a matcher
that guesses. Three Bristol walls are in, from Ben's Google Maps long-presses; the rest of Bristol,
Cardiff and Swansea are BTL-B118, by hand — the OpenStreetMap fetch script stays in the repo for
when the list outgrows a person.

**The cost.** Two releases that were superseded within hours, and a rules deploy (BTL-B119) to
remove what the morning added — deployed the next day, 2026-09-30. Not on a phone yet (BTL-B114). Cache v74 → v79 across the day.

---

## Help is a button, and the app has a guide — 2026-09-24

Ben, in the morning: *"The feedback widget and 'how app works'…. Can we make them more prominent."*
By the evening both were, in one release, on his word: *"Build it now so it's ready to go. Then
push straight to main now (cos I trust you)."* Version 1.0.0 → 1.1.0. The day's detail is in
`logs/2026-09-24.md`; the spec is `docs/specs/betalog_help_and_feedback_spec.md`.

**What was wrong.** Feedback was one button at the foot of Settings, under *Data* and *Restore
defaults*, and the only "how it works" was the pyramid explainer, reached from three small links.
Both worked; neither could be found. BTL-B15 — has a feedback submission ever arrived? — had sat
open since August because nobody used the button.

**What shipped.**

1. **A HELP chip in the header**, brand blue on a blue tint, on both header variants, first of the
   three buttons. Ben picked it from four rendered treatments over a grey icon, a bigger blue icon
   and a filled disc: *"The blue labelled chip that says help? That's my fav."* It opens a sheet
   with two cards and nothing else — *How BetaLog works* and *Send feedback* — and the same
   build line Settings shows.
2. **The guide, `/help.html`.** Fourteen chapters, about 5,500 words, on the explainer's template,
   every screen and feature in plain words, the grade-and-goals material as chapter 5 with a link to
   the full explainer. Written from three parallel read-only sweeps of the code, not from the
   specs — the privacy copy had been written from the plan and was wrong in four places, and the
   guide was not going to repeat that. The sweeps corrected the spec twice (no account-less mode;
   no email address anywhere) and found seven things the guide now describes honestly rather than
   hides: BTL-B63 to B69, among them a push notification that says *tap to log* and opens nothing,
   and a hangboard session saved as planned even when ended early.
3. **A rule so it stays true.** The pre-merge checklist now requires `help.html` to change in the
   same commit as anything the climber can see. The guide carries no date and no version, on
   purpose; it describes the app as it is, and the checklist is what makes that so.

**Decisions.** One header button, not two. Two pages cross-linked, not one long one. Settings keeps
its feedback button. The guide says there is no delete-account button and how to be deleted by hand.
A GitHub wiki was rejected for its foreign look and edit friction; an in-app page for sitting behind
the sign-in wall.

**The cost.** Verified in Chromium at 320, 390 and 1280 px, by build, 744 tests and lint — not on a
phone, and not the one thing the spec called the gate: BTL-B15, a feedback submission seen arriving,
cannot be checked from a cloud session because the feedback worker sits behind its proxy. Ben chose
to release anyway and check it live; the row stays open until he has. Cache v42 → v43.

---

## The grade pyramid is finished — 2026-09-13

Eight releases in one day, each on its own branch and each merged on Ben's word, and the
project that started on 11 September as *"the next thing I want to build completely"* is
built. Every step of `betalog_grade_pyramid_spec.md` §9a is shipped and every question in
§9b is answered. The day's detail is in `logs/2026-09-13.md`; this is what changed and why.

**It began with a 2/5.** Ben set *send a 6a* against a 6a he had sent the week before, on
a complete base, and the card scored it 2 and never called it done. Worked back, the 2 was
exact arithmetic: the forecast charged 48 days to "move up" to a grade already climbed, and
auto-achieve only counted sends dated after the goal was set. Both were rules written the
day before with good reasons, and both were wrong the moment a real log met them. That
pattern — a real reading catching a plausible rule — ran through the whole day.

**What shipped, in order**

1. **A sent grade is a done goal.** Any send in the pyramid window counts; `goalEvidence`
   records what achieved a goal (the send and its date, the base, or the value) and
   `achievedBy` stores it. The sheet refuses a goal the log has already met and says why.
   A sent target charges no grade-change time. Achieved goals appear in History on the day
   of the send. The Dashboard draws a pyramid with no goal set.
2. **One vocabulary** (BTL-B34). *Project* meant the hardest send on the Dashboard and the
   not-sent outcome in the logger — the climbing meaning, and the Dashboard had it backwards.
   Now **Base · Best · Flash**, goals are **Send 6c / Own 6c**, and *Consistent* is gone from
   every screen with the level word derived from the base. **Q3 fell out of it**: friends see
   Base, from `buildPublicProfileWithBase`, lower and true.
3. **The dots read the deadline margin alone.** They could fall with a short deadline but
   never rise with a long one; a forming base was a ceiling of 3. Now a ratio of projected
   days to days available, 5 down to 1, and the label beside them still describes the base.
   The two are allowed to disagree. **One goal per type** landed with it.
4. **An Own goal forecasts the row it is waiting on** (BTL-B33): the target's own eight
   sends as a third step, at the rate on that grade or the base rate with a stated source.
5. **The level badge**, from the base, and the picker's numbers coloured by band — after a
   first cut with captions between bands that Ben rejected the same hour.
6. **The widget says less**: chart, one forecast line, *View goal →*. The sentences live on
   the goal.
7. **The explainer** (BTL-B19), last, once the words had settled: a public static page at
   `/pyramid.html` covering grades, levels, the readings, the pyramid, goals, the dots, the
   forecast and the sources, linked from the widget and the goal card.

**What the model looks like now.** One reader (`currentReading`) over one window (180 days)
feeds one assembly (`readGradeGoal`) that every screen draws from, and one vocabulary names
what it returns. Every threshold — the 1·2·4·8 shape, the 8-send ownership rule, the
window, the default days per grade, the margin bands — is a named constant with a stated
reason, and the explainer says as much to the climber. Nothing in it is a probability.

**The cost.** Nothing but the explainer was verified in the running app; everything sits
behind sign-in, so Ben checked each release on his phone after the merge. Eight cache
bumps, v16 → v24. Left on the backlog: route identity (Q4, BTL-B11), which matters more
now that the per-session cap is gone, and the privacy and deletion rows, which are not
pyramid work.

---

## "Currently" is the base grade — 2026-09-12

Step 1 of the pyramid build order, and the first of the four open questions answered.
**Ben's call on Q1: Base.** The goal header read `Currently V4 (all time)` directly
above a pyramid that disagreed with it — two readings of one log on one card, which is
the failure the whole spec exists to remove, and it was visible on screen.

`lib/goals.js` now holds **one reader**. `currentReading` builds the pyramid once and
returns all three readings; `getCurrentValueDetail` leads with `base` and carries
`project` alongside, so the card can show what the old number was without pretending it
is what you climb. Every surface that says "what grade you are" goes through it.

**The blast radius was bigger than the spec claimed, in both directions.** The "four
call sites" turned out to be one function plus one — `getCurrentValueDetail` already
fed the header, the progress baseline *and* auto-achieve — so three of the four moved
together, and `coach.js` came along as a fifth nobody had counted: the AI was being told
`currently 6b (all time — nothing consistent in the last 90 days)` and is now told a
base grade, its window, and the hardest send beside it.

**The real outlier was `LevelCard.jsx`.** It reimplemented the 90d-else-all-time
fallback inline rather than importing it, so it would have inherited nothing and the
Dashboard would have gone on disagreeing with Plan › Goals. It also skipped
`MIN_WINDOW_SESSIONS`, the rule added on 11 September precisely because three warm-up
V1s had rewritten a V4 climber as V1 — that bug was still live on the Dashboard. It now
reads `currentReading`, passed down from `Dashboard.jsx`.

### What deliberately did not change

**Auto-achieve still reads the old consistent grade**, on its original 90-day window,
as `getAchievementValueDetail`. Pointing it at the base would mean a goal could not tick
off until 8 sends at the target — right for *become a 7a climber*, wrong for *send a
7a*, and every existing goal was created meaning the second. Which kind a goal is is
Q2, and answering Q1 must not answer Q2 by side effect. The six tests that covered the
old reading followed it to the new name rather than being deleted; they are now the
guard that the two stay apart.

**`buildPublicProfile` is untouched** — that is Q3, and what friends see changes once or
not at all. Worth recording that it already publishes `consistent`, `project` and
`flash` side by side, so step 4 is an additive change to a shape that exists, not the
redesign the build order assumed.

### The window moved 90 → 180 with it

A base needs 8 credited sends at one grade, capped at 2 per session, so it takes four
separate sessions; 90 days of ordinary climbing rarely contains that, and a base that
can never fill is not a measurement. `GRADE_WINDOW_DAYS` is now `PYRAMID_WINDOW_DAYS`.
`ACHIEVE_WINDOW_DAYS` keeps the 90 auto-achieve still uses — two windows, but now
because two different questions are being asked rather than by accident.

### What it costs, which is the part to watch

Base is absent more often than the spec's discussion implied. Run over a rope log
shaped like Ben's real export — credited `6b+ 1, 6b 2, 6a+ 4, 6a 7` — the card reads
**"No base yet · project 6b+"**, one 6a send short of `Currently 6a`. And because
`calcGoalProgress` reads `null` as zero, **the progress bar sits at 0% until a base
exists**. The pyramid and its readiness sentences still render underneath, so the card
is not bare, but this is the honest cost of the honest number and it may be too blunt.
If it is, the fix is to let the *bar* fall back to readiness `pct` while the *number*
stays absent: a bar and a grade are different claims, and only the grade has to be owned.

**Not verified in the running app** — Plan › Goals and the Dashboard are both behind
sign-in. 517 tests (8 new), 0 lint errors, build clean, and the readings above were
produced by running the reader over a synthetic log of that shape.

---

## Grade pyramid — phase 2, wired up — 2026-09-12

Plan › Goals and both Dashboard climbing widgets now read `lib/pyramid.js`.
`scoreGradeGoal` and its four tuning constants are **deleted**, not carried across —
that they could be deleted is the evidence the rewrite was worth doing.
`gradeGoalScore.js` keeps only the time side (`gradeTimeline`, `paceReference`), which
phase 3 needs. One shared `components/ui/PyramidChart.jsx` draws the tiers on both
screens, so a goal cannot read one way in Plan and another on the Dashboard.

**Rows run easiest-at-top, target-at-bottom** — a funnel narrowing to the goal. Ben
asked for it; it also fixed an inconsistency, since `GradeChart` on the same widget has
always sorted easiest-first and the old pyramid ran the ladder the opposite way to the
chart directly beneath it.

**Ben's real export found a defect no fixture had.** His rope pyramid built `6b+ 1/1,
6b 2/2, 6a+ 4/4, 6a 7/8` — three rows full, the base one send short — and scored **1,
"No base yet"**: the same mark as someone who has never tied in. Readiness counted
consecutive met tiers from the bottom, and counting whole tiers can only answer in
quarters. Bottom-up counting had itself been written the day before to fix the opposite
defect (a full easy row carrying an empty top, reading 57% ready for V6). Both were
attempts to get a structural answer out of a tier *count*.

Readiness is now the **weakest tier of the base beneath the target**:
`pct = min(have/need)` over the tiers below the target, the target tier excluded
because an empty top row is the normal state of a goal. The old defect stays fixed — an
empty V5 row is a zero-width link, and no amount of V3 makes V6 partly built — and it
discriminates harder than before: a V4 climber with a broad base now reads `Base
complete` for V5 and a flat 0% for V6, where the old model gave a comfortable 50%.

Three reversals in two days (depth 4→3→4, the truncation rule, and now bottom-up
counting) were all caught the same way: putting a real log through the model and
reading the output, rather than reasoning about it.

**The goal picker now carries the reading on the chips themselves.** `pyramidLadder()`
scores every grade off one pass over the log, and `GradeTargetPicker` marks the ones the
log supports, so which targets are backed by a base is visible before you pick rather
than after. The ramp is deliberately **one-sided**: tinting by `SCORE_COLOR` would paint
twelve of eighteen chips red, and a wall of red reads as a refusal to let you choose —
an empty base is the log having nothing to say, not evidence the climber cannot do the
grade. Ben's rope ladder shows green to 6b, amber on 6b+ and 6c, plain above; his
boulder ladder is entirely plain, which is correct for one session in 180 days.

509 tests, 0 lint errors, build clean. Detail in `logs/2026-09-12.md`.

---

## Grade pyramid — the model, wired to nothing — 2026-09-12

On a branch, not released, and deliberately invisible. Phase 1 of
`docs/specs/betalog_grade_pyramid_spec.md`.

Yesterday's three defects in the grade goal feature were **one abstraction failing
three times**, not three mistakes. `calcConsistentGrade` crushes a whole log into a
single grade; every fix since has smuggled a discarded piece back in, four tuning
constants in a day. The log is already pyramid-shaped — one row per climb, graded,
with an outcome — and `GradeChart` even draws it. Nothing reads it.

Checked the idea against the literature before building on it: the grade pyramid is
standard and old (Hörst, *How to Climb 5.12*), canonical shape **1 · 2 · 4 · 8** at
2:1 per tier, and progression does slow sharply with grade. Not claimed: the
widely-copied "tripling in difficulty per V-grade", which is a blog summary rather
than a measurement.

`lib/pyramid.js` replaces one number with three readings — **Project** (hardest
sent), **Working** (hardest genuinely tried), **Base** (hardest grade whose own
pyramid is complete) — and a readiness figure that is simply how much of the 1·2·4·8
under a target exists. Surplus spills downward, so ten 6c+ sends demonstrate the 6c
tier while one 7a send fills only the top tier. `score = 1 + pct × 4`: **the scale is
the completeness, so there is nothing to tune.** All four of yesterday's constants
become unnecessary rather than kept — which is the test of whether the model is
actually better.

Phase 1 then earned its keep, from Ben reading the output rather than the code. He
pointed out that low grades do not need depth and that the trivial threshold rises as
you climb harder. Chasing that found the real bug: **readiness now builds from the
bottom, stopping at the first gap**, because counting total material let a full easy
row carry an empty top — a climber whose best send was V4 read *57% ready for V6*, and
33% now. A pyramid with a hole in it is built up to the hole.

Depth itself went to three and back to four. The evidence for cutting it (*53% ready
for V7*) had been measured before the counting was fixed and did not survive the fix —
re-measured it read 25%. So depth stays at the literature's four tiers, and Ben's
point is answered by **surplus spill** instead: volume at the grades above flows down
and covers the warm-up tier nobody logs, while a climber with no volume has nothing to
spill and is not flattered.

Two definitions were wrong and are fixed: `baseGrade` conflated *readiness* with
*ownership* — one V6 send on a broad base made Base report V6 — and now reads the
spread directly, answering V4 on the same log. The truncation rule from earlier that
day is reversed: a shallow pyramid at a low grade is the right shape, not a broken
one.

Still open before phase 2 touches a screen: whether the model describes a **real** log
better than the number does. That needs Ben's export — the app has one at
Settings › Data › Export JSON — because nothing in the cloud session can reach his
Firestore, where the rules scope every user document to its owner.

## Grade goals — 90 days, and an achievability rating — 2026-09-11

On a branch, not released. Two asks, one piece of work: **"can the goal be against
the last 90 days not all time?"** and **"any way to build in the achievability as with
the weight?"**

**"Currently V4" now means the last 90 days**, with an all-time fallback and the words
`(all time)` when it falls back — the same rule `LevelCard.jsx` has used on the
Dashboard for months, so the two screens stop disagreeing about what grade you climb.
All-time was a *career high* being used as a starting point: the progress bar measured
from somewhere you might not have been for two years.

The fallback surfaced a flaw worth more than the window change: a goal could **tick
itself off against a season that ended fifteen months ago**. Auto-achieve now refuses
to fire on a fallback figure at all — the card still shows full progress and "At
target!", it just will not declare the goal done on stale evidence. Achieving a goal
is a claim about now.

**The achievability rating for grades** is phase C of the goals spec, in the same
shape as the weight half: four signals deducting from 5 — pace, volume, reach,
schedule debt. The pace reference is the part that earns its keep: `gradeTimeline`
replays the consistent grade over a rolling window at fortnightly steps and reads how
long a grade has actually taken *this athlete*, on the same ≥3 attempts / ≥40% rule
the goal will be judged by. There is no published figure for how long a climbing grade
takes, so the no-history fallback is a **stated convention** and the UI says which it
is using — a default must never be shown as though it were measured.

Two rules in the timeline came from the first screenshot rather than from review: a
**regained** grade counts (running-max tracking reported "no grade change" for someone
who had climbed V3 → V4, because a V6 season two years earlier owned the high-water
mark), and a rise has to **stick** for a second sample or it is one good fortnight,
not a grade.

Nothing here ever blocks a goal. A weight goal is refused above the healthy ceiling
because that is a health risk; climbing a grade quickly is not. This is a forecast.

**Hotfixed the same day**: the score went *down* as activity went *up*. An empty log
scored 3 and a log with one session scored 2, because volume and reach both charged
for inactivity and only the zero-session case was guarded against the double-count —
going bouldering made the goal look less achievable. The bottom volume band now
charges `IDLE_PENALTY` instead of reach, and the constant is set by the constraint
(it must beat the worst any busier band can total, 0.75 + 1) rather than picked. The
guard is a property test across the whole range of session counts, not the two data
points from the report.

**Hotfixed again**, from Ben's follow-up ("I did one V1 Wednesday"): his card was
right, but the case one climb away from it was not. `calcConsistentGrade` asks for
three attempts *at a grade*, which one evening of warm-ups meets on its own — three
V1s would have reported `Currently V1 · 4 grades to go` for a V4 climber, labelled as
a live 90-day reading. The same hole put a fake V1→V4 jump in the timeline and set
the pace reference to **nine days a grade**, quietly disabling the pace factor.
`MIN_WINDOW_SESSIONS = 3` now gates both readers: below it the window is not read at
all. Seven tests failed on the new rule and all seven deserved to — they built grade
eras out of single sessions, a log nobody has.

## Weekly Shameometer — a dial for the week, sealed every week — 2026-09-10

Released. The Dashboard had nine widgets summarising what *was* logged, and nothing at all that
noticed what wasn't. A routine could sit in the schedule firing reminders for six weeks and never
surface anywhere as a failure. This is the counterweight: **one needle dial, one week, three inputs.**

**Training 75 · Schedule 25 · Alcohol −25 to +10.** Training is the backbone rather than the schedule,
because an adherence-only card reads zero every week for anyone whose schedule is aspirational, and a
gauge with one value is not a gauge. Sessions score by *type* (climb and hangboard 3, gym and swim and
sport 2, walk 1), capped at 4 a day, against a target of 9 a week — deliberately **not** by duration or
calories, because most walks are logged against an untouched 30-minute default and every
duration-derived figure inherits that error. Alcohol allows the UK weekly guideline of 14 units, then
takes a point per unit over to a −25 floor, and pays +10 for a dry week.

Three rules decide what is fair to count, and they matter more than the arithmetic: **today is never
missed** (the window ends yesterday — a routine due today is still in play); **nothing before an
entry's `remindFrom`** (so adding a routine today does not open with weeks of retroactive failure);
and **default routines match by family, not by versioned id** (a schedule pointing at
`dr-submaxrepeaters-v5` still credits the `-v4` sessions in the log, which a strict match reported as
"never done").

Two decisions changed *during* the build, both because the numbers were checked against real weeks
rather than assumed:

- **The schedule is scored per day, not per routine instance.** Three routines due on a Monday is one
  due day. Scored per instance, a schedule asking for 17 sessions a week made a genuinely good week of
  prehab bank 3/17 and the component was unwinnable. Ben asked whether the penalty was too big; the
  weight was right, the denominator was not.
- **EXCELLENT starts at 88, not 85.** Perfect training plus the dry bonus is exactly 85, so an 85
  threshold let a week with the schedule wholly ignored read EXCELLENT — the schedule could never
  affect the verdict at the top of the scale, which is most of the point of having it. Two tests hold
  that boundary by name.

Mid-week the needle reads **on pace**, with the elapsed-day divisor floored at three so Monday is
neither automatically dire nor flattered by a single walk. It drifts down on a day nothing is logged
and jumps up when something is — a live nudge rather than a Sunday verdict.

**Each completed week is sealed** into `il_weekScores` and synced. There is no Sunday-night job to run
one — a PWA cannot wake itself at 23:59, the push Worker holds no session data, and Pages has no
per-user cron — so a week is frozen on the first app open after it ends, with backfill for anything
missed. It is stored rather than derived because every input is mutable: editing the schedule would
shrink the denominator for every week that ever ran and silently improve the whole history. Sealing is
idempotent, records carry a `scoreVersion`, and the Firestore merge for this key unions by week instead
of replacing so two devices that sealed different weeks offline keep both.

The dial is inline SVG, no library added. Band labels sit in a legend row rather than on the arc —
five labels round a semicircle either collide at the ends or need tangential rotation, both of which
read badly at phone width.

Verified against the real export at 420px in three states — 85 GOOD on the live week, 0 VERY POOR with
a holiday-sized drink log, 100 EXCELLENT with the scheduled routines honoured — and 25 weeks
backfilled on first open, byte-identical after a second. 409 tests across 15 files.

**Known limitation:** backfilling scored w/c 13 April at 100 EXCELLENT — five consecutive days of ankle
rehab physio, since a `gym` session scores 2 whatever it contains. During an injury that arguably *is*
an excellent week; against that, it makes early history not comparable with recent weeks. `difficulty`
would not fix it (those were logged as 2, like everything else). Recorded in the spec, model unchanged.

Spec: `docs/specs/betalog_shameometer_spec.md`.

---

## The AI coach costs a third of the tokens — 2026-09-10

Released. Ben hit Groq's rate limit on the Coach page and asked whether his own training data was the
cause. **It was not.** Groq's pre-flight check bills the prompt *plus whatever completion you reserve
via `max_tokens`*, and `callGroq` hardcoded 1400 for every call. Of a typical 2481-token request,
~1400 was the reservation, ~540 was fixed scaffolding and only ~540 was actual session data. At ~2500
a call against an 8000/min ceiling you get **three requests a minute**, full stop.

The real waste was the dashboard tip: `CoachTip` shared `callGroq`, so a twenty-word sentence shipped
the entire fourteen-day per-session context *and* reserved 1400 output tokens. **2706 tokens to
produce one sentence, now 903.**

Four changes. **`max_tokens` is per-call** (1400 analysis, 400 tip) — not lower than 400, because
gpt-oss is a reasoning model and its reasoning comes out of the same budget, so a tight cap returns a
well-formed *empty* response. **Summary context** for the tip drops the per-session blocks, 1006 → 203
tokens. **Rate limits are translated** into "Geoff is out of breath. The free AI tier allows about
three requests a minute. Try again in 10s." rather than a wall of org ids. **Session notes are capped**
at 200 chars — unbounded free text was the one realistic way a user's own data could blow the limit on
its own. The tip cache is also keyed on the date alone rather than date+persona, so trying all four
personas costs zero extra calls instead of four.

The full analysis is deliberately untouched: it is the one call that genuinely wants the detail and
the output budget.

Structurally this pulled `lib/coach.js` and `lib/goals.js` out of `pages/Coach.jsx` and
`hooks/useGoals.js` (Coach.jsx 539 → 300 lines), because `lib/` must not reach into a hook that
imports `useData` from `App.jsx` — that would drag the whole DataContext into the graph.

Also fixed a **flaky test the merge exposed**: `weightGoalScore.test.js` asserted a fixed 120ms
wall-clock budget where the real figure is ~75ms, and adding a thirteenth file to the parallel suite
was enough to tip it over (0/25 runs failed before, 2/25 after). It now compares the bounded call
against the unbounded one — ~75ms vs ~540ms, so a 3x gate still catches the regression it exists for
while calibrating itself to the machine. 0/30 failures after.

366 tests (32 new), lint clean, build clean.

---

## The alcohol streak has twelve rungs, not six — 2026-09-09

Released. The milestone ladder on the alcohol widget was `7 / 14 / 30 / 60 / 90 / 180`, which meant a
month of nothing between 30 and 60 and **three months of nothing between 90 and 180**. A streak card
whose reward schedule goes quiet exactly where the streak gets hardest is working against itself. It
is now twelve rungs — weekly to three weeks, fortnightly to two months, monthly to six, then 270 and
365 — each with its own palette, icon and label in the existing house style.

The card also **distinguishes the day a rung is cleared from the days spent standing on it**, which it
never did: at 90 days the card behaved identically on day 90 and day 119. Motion now scales with where
the streak actually is. A hairline line under the week strip says how far the next rung is and fills
towards it — with twelve rungs there is nearly always one in view, and it is what makes the denser
ladder legible rather than a surprise every few weeks.

All of it is CSS keyframes; no animation library, nothing added to the bundle. `BarTimeline` is
untouched, so cardio and the level cards are unaffected.

**It now respects `prefers-reduced-motion`, which it never did** — this is the only component in the
app that defines keyframes, so that gap lived entirely here. Decorative layers are removed rather than
frozen: a stopped sheen is a stray band across the card, not a neutral resting state.

Two bugs the screenshots caught, both invisible in code review: the next-rung track used the tier
border at full strength, so an **empty** track read as a **finished** bar on the amber tiers; and the
sheen sat frozen mid-card under reduced motion. Rendering at eighteen streak lengths found both.

Detail in `logs/2026-09-09.md`.

---

## Weight goals are scored, not just checked — 2026-09-04

Released. A weight goal now carries a **1–5 achievability score** with the reasons behind it: five
dots on the Dashboard card, the mark plus label plus up to two reasons in Plan › Goals and in the
sheet that sets it, scoring live as the target and date change.

**This is the half no rulebook can do.** `weightRate.js` asks whether a rate is *healthy* — physiology,
the same for everyone at a given bodyweight. `weightGoalScore.js` asks whether *this athlete on this
evidence* will do it, and the answer is in their own log: the best month they have actually sustained,
which way the line is pointing now, and progress against time elapsed. Two goals can ask for the same
safe 0.6 kg/week and be worlds apart.

Scored by deduction from 5, so the top of the scale means "nothing here argues against it" rather than
"we found five good things". The calorie picture rides along: the deficit needs no assumptions
(kg/wk × 7,700 ÷ 7), while what it *means* needs maintenance — and since `AthleteProfile` holds no age
or sex, `estimateMaintenance` takes them optionally and **returns its assumptions** rather than
pretending. Training frequency is measured off the session log, not asked.

**The score never blocks.** `weightRate.blocked` remains the only thing that disables Save. A poor bet
inside the healthy rate is the user's call — which is why the two are separate files.

Phases B (one-tap counter-offers in the sheet) and C (climbing goals scored off grade distance, past
jump times and volume) are specced and unbuilt. Detail and the worked example in `logs/2026-09-04.md`.

---

## Weight goals know what a healthy rate is — 2026-09-04

Released. A goal is a distance and a date, which together are a **rate** nobody was being shown. The
card now says `Lose 0.7 kg/wk · 3 kg/month · 14d left`, the goal carries the reasoning, and the sheet
**will not save a loss that is too fast**.

The limit is two ceilings, tighter wins: **1 kg/week** (NHS) and **1% of bodyweight per week**. The
proportional one exists because a flat kg figure is the wrong shape for a climbing app — 1 kg/week off
55 kg is nearly twice the ask it is off 100 kg. Garthe et al. (2011) ran elite athletes at 0.7%/week
against 1.4%: the slow group gained lean mass and improved jump and bench press, the fast group did
not. **0.7% is the top of "steady", a ceiling and not a target** — the study compared 0.7 against 1.4
and nothing slower, so nothing in the app nudges anyone toward it.

Gains are flagged, never blocked: unrealistic is not unsafe, and the hard stop exists for the health
risk that comes with rapid loss. Goals also now report what is left in kg *and* as a share of
bodyweight, plus the size of the cut itself.

**Checked against an outside source** the same day: a general-population dieting guide landed on the
same target window for the same goal, and differs only in stopping at 2%/week where we stop at 1%.
Kept ours — it cites no athlete literature, and this is a climbing app.

Two bugs worth remembering, both the same root: a verdict decided on **more precision than the screen
shows**. Exactly 0.7%/week flagged as exceeding 0.7%, and a rate of 0.9578 kg/wk refused for being
"above the 0.96 kg/wk ceiling" when it displays as 0.96. Compare on the rounded value, always.

---

## The weight widget joins the widget system — 2026-09-04

Released. It was the last widget with no body — no `WidgetShell`, no timeframe chips, no chart —
because phases B and D of the widget system spec wired cardio, gym, alcohol and the level cards and
left it behind. It now has `30d / 90d / 12m` chips, persisted per card like every other widget, and a
trend chart with the weight goal drawn on the axis.

**Bars were the wrong shape, so there are now two.** `BarTimeline` measures from zero, which is right
for minutes trained and units drunk and useless for bodyweight — at 78 kg a year of weigh-ins is a
row of identical bars. `lib/trendChart.js` + `TrendTimeline` are the second shape, and the rule for
which a card uses is what its number *is*: totals get `buildValueTimeline` and bars, levels get
`buildAverageTimeline` and a zoomed line.

A zoomed axis lies easily, so three constraints hold it honest: a 2 kg floor under the span so daily
noise stays flat, bounds snapping outward to 0.5 kg so the ticks are readable, and a target line that
only appears while it can share the scale — a goal 19 kg away would squash a month of weigh-ins into
one band, so past that the card says so in words instead. Gaps stay gaps: a missed fortnight is a
hole in the record, not a change in bodyweight.

The header is untouched, so the collapsed card is exactly what shipped before. Detail in
`logs/2026-09-04.md`.

---

## Route B is live — web push reminders sending — 2026-09-04

Merged, deployed and **verified on a real iPhone**: a reminder fired, the notification appeared, and
tapping it opened the app. The whole chain is proven — cron → KV → due-check → VAPID signing → Apple
→ service worker → notification → tap. Route A is untouched and still works; the two are independent,
as designed.

**What it took beyond the merge**, none of which a cloud session could do: `firebase deploy` for the
rules, `wrangler kv namespace create SUBS`, the VAPID secrets, `wrangler deploy`, the Pages
environment variable, and a phone.

### Three things went wrong, and each is worth keeping

**The rules deploy silently did nothing.** Run from a stale `main` checkout it reported
`already up to date, skipping upload` — a success message for deploying the *vulnerable* rules. The
CLI reads the working tree and knows nothing about branches. Check the output says `released rules`.

**Both VAPID secrets were set to literal placeholder text.** The documented flow printed the two keys
and asked for them to be pasted into two further commands; the placeholders went in verbatim. It
surfaced only as `Invalid EC key ... Point is not on curve` from inside the push library, five
minutes at a time. Now `scripts/rotate-vapid-keys.mjs` generates the pair and pipes both halves
straight to wrangler — nothing displayed, nothing copied, and it refuses anything not 87/43 chars.

**Every send failure was invisible.** `sendDue` swallowed exceptions into `stats.failed` and threw
the stats away inside `ctx.waitUntil`, so a failing send and having nothing to send looked identical:
`outcome=ok`, no logs, no exceptions. Three log lines turned an hour of guesswork into two decisive
answers — first Apple rejecting with `VapidPkHashMismatch`, then a clean `sent:1`.
**The smoke test passes 30 checks against a stubbed push service, which is why this shipped looking
verified.** It cannot see anything a real push service does.

### Also fixed

**Tapping a notification did nothing.** `notificationclick` used `client.navigate()` with a
`client.focus()` fallback; on an installed iOS web app `navigate()` can reject and `focus()` is then
a no-op, so the chain silently did nothing. Now focus-else-`openWindow`. That loses the deep link
when a window is already open — accepted, since the app opening at all is the point and the
notification names the routine. `CACHE_NAME` v3 → v4 so installed apps drop the stale asset cache.

**Rotation is not free once live.** The public key is baked into the app bundle at build time *and*
into every subscription when it is created, so rotating means: set the Pages variable, rebuild, and
turn notifications off and on again on every device. It was free at 10:00 and cost all three by 10:30.

**Icon confirmed fine on iOS** — the SVG renders, so no PNG work is needed. **Still unverified:**
whether `navigator.setAppBadge` does anything. Does not block anything.

---

## Schedule reminders — Route B, web push — 2026-09-03 *(shipped 2026-09-04 — see above)*

Route A shipped on 19 August and the spec's build order said to live with it for a fortnight before
deciding whether push was worth its cost. Ben's verdict on 3 September: **"works but it's rough."**
The roughness was the mechanism, not the idea — a calendar alert opens the Calendar app, arrives on
the phone's refresh schedule rather than yours, and needs the iOS **Remove Alerts** toggle turned off
by hand before it fires at all. None of that is fixable inside Route A.

**Route A is kept, not replaced.** The two are independent: either, both or neither can be on. Push
is better where it works, the calendar feed works everywhere.

**What's built:** `pushSchedule.js` (the due-time rule, pure and tested) and `push.js` (support
detection, tokens, subscription handling) in the app; `usePush` + `PushSync` mirroring the
`useCalendarFeed` + `CalendarFeedSync` pattern; a `PushReminders` card in Plan → Schedule; `push` and
`notificationclick` handlers in `sw.js`; and `workers/betalog-push/`, a KV-backed Worker with a `*/5`
cron sender. **`CACHE_NAME` bumped v2 → v3** — without it an existing install never receives the new
handlers.

**The Worker imports the app's `pushSchedule.js` directly** rather than reimplementing the rule,
following the precedent the calendar Worker set by keeping the whole `.ics` builder in the app.
Confirmed by grepping the bundled output.

**Decisions worth keeping:** a push subscription is per device, so `il_pushSub` is deliberately
excluded from Firestore sync — the opposite of the shared calendar token, and syncing it would let
turning notifications off on the phone break the laptop. A 60-minute grace window stops a Worker
outage firing a morning's worth of reminders at 11am. Dedupe is per entry per local day. There is no
`GET` on the Worker, so a leaked token cannot be read back into a sendable endpoint.

**Correction on the record:** I had told Ben snooze/done buttons were a Route B win. That is a Push
API capability in general; whether iOS honours notification `actions` in an installed web app is
unverified, and nothing built depends on it. Noted in the spec so it isn't inherited as fact.

**Verified:** 246 tests (was 190), build green, lint 0 errors. 18 Worker smoke checks against an
in-memory KV and a stubbed push service. `wrangler deploy --dry-run` bundles at 18.56 KiB. The card
driven in Chromium across all five device states. **Not verified: any notification reaching a real
phone** — that needs VAPID keys, a KV namespace, a deploy and a device.

**Two things stand between this and working:** the deploy steps in
`workers/betalog-push/README.md`, and a merge. Both are Ben's.

---

## Docs caught up with the app — 2026-09-03

First session in a fortnight, opened with "what's next". Establishing that turned up the
documentation describing an app that no longer exists. No source changed; all of this is correction.

**The privacy spec claimed BetaLog uses no analytics.** It has since the Cloudflare Web Analytics
beacon shipped — this was the follow-up recorded in the DEVLOG at the time and never actioned. The
legal section's "does not use advertising networks, analytics platforms, or tracking pixels" is now
a Cloudflare row in the third-party table, a narrowed sentence (advertising networks and *cross-site*
pixels, still true), and a paragraph on why cookieless matters: nothing stored on the device, no
identifier surviving a visit, so no PECR consent banner and nothing to opt out of. The plain-English
"What we don't do" list says the same in its own register, leading with "we do count page views" —
a reader who spots the omission themselves stops trusting the rest of the list.

**Scope worth stating plainly: the privacy page does not exist.** No `/privacy` route, no HTML file
— the spec is the only artefact. So nobody was ever served the wrong text; it was wrong in the
document that becomes the page, which is why fixing it now is the whole point. `CLAUDE.md` records
the page as unbuilt so the next session doesn't rediscover it.

**Four specs said "Planned" for features that are live** — each checked against the code, not
assumed: IA declutter (all four phases shipped 2026-08-20, while its own header said not started),
Goals (`GoalsSection.jsx`, `Storage.saveGoals`, `Goal` in `types.js` — the typedef matches the spec
field for field), Health log (`HealthMode` in `Log.jsx`, `useDrinkLog.js`, `AlcoholFreeCard.jsx`),
and calorie tracking (MET tables and `estimateSessionKcalMid()` in `stats.js`). All four are kept as
design records with headers pointing at the implementing files. A stale header is worse than none —
it invites building the same thing twice.

**`CLAUDE.md` corrected too:** `Log.jsx` described three modes where `MODES` has five (Cardio and
Health were added, the note never followed), and six specs on disk were missing from the
documentation index.

190 tests passing, build green, lint 0 errors (15 pre-existing `exhaustive-deps` warnings, untouched).

**Still open, unchanged by today:** the `friendCodes` Firestore rule fix is merged to `main` but
**not deployed** — rules don't ship with a Cloudflare deploy, so production stays exposed until
`cd betalog-react && firebase deploy --only firestore:rules` is run from the laptop. That is one
command and the highest-value item outstanding.

---

## Calendar day readout says minutes, not "m" — 2026-08-21

Reported from the live calendar: "Thu 20 · Sport 50m" read as fifty *metres*. It was fifty minutes —
`describeDay` printed `cardioDurationMins + 'm'` on a line that sits beside swim and run distances.

Minutes are now spelled out, and distance leads where it was logged, since that is usually what you
set out to do: "Run 5.0 km · 28 min", "Swim 800 m · 40 min", "Swim 800 m" with no duration, "Sport
50 min" with no distance. Formatting follows `fmtDist`, and `deriveSessionMetres` converts pool
lengths and miles as everywhere else.

**Calories were considered as the unit here and on the cardio chart, and rejected.** A kcal figure
estimates METs × weight × time rather than recording something logged — the MET correction on the
19th silently rewrote every historical figure, and a new weight entry shifts the past too. The
calendar answers what you did, not what it cost; calories stay a footnote under the cardio chart. A
`mins / kcal` toggle on the chart is cheap now that `BarTimeline` and `estimateSessionKcalMid` exist,
and kcal beats distance as a second unit (km cannot be summed across swim, run and cycle in one
bar) — but Ben's call was that the card is busy enough. Recorded here so the argument is not
reconstructed from scratch later.

Verified in a browser across five days covering each shape. Lint clean, 190 tests (was 188), build
green.

---

## Cardio calories now follow the selected bar — 2026-08-21

Reported from the live card: tapping a bar updated the summary line ("week of 15/6 · 10 sessions ·
8h 30m") but left the calories at the 90-day total underneath it. The figure did change with the
window chips, so it was not frozen — it just had nothing to do with the selection.

`buildStats` totalled calories across the window and the card rendered that unconditionally. The
per-session estimate moved into `estimateSessionKcalMid()` in `stats.js`, and the card now uses it
twice: summed for the window total, and through `buildValueTimeline` for a per-bucket series. Select
a bar and it reports that bucket; clear the selection and the total returns. A bucket with sessions
but no usable estimate says so rather than showing "~0 kcal".

Extracting it added 6 tests to a calculation that had been 25 lines inline in a component —
including that a session is costed at the body weight recorded on or before it, never today's.

Verified in a browser: 30d/90d/12m totals ~10,683 / ~32,067 / ~102,471 kcal, three bars at 90d
giving ~2,080 / ~3,687 / ~1,849 consistent with their own durations, and clearing the selection
returning the exact unpicked total. Lint clean, 188 tests (was 182), build green.

---

## 2026-08-21 — the dashboard widget system, end to end

One day, seven releases: all six phases of `docs/specs/betalog_widget_system_spec.md` plus a
cleanup. The spec was written the day before and not built; it is now finished, and kept as the
record of what was decided and why. Per-phase entries follow this one; the day's detail is in
`logs/2026-08-21.md`.

Two fixes landed after this summary was written, from Ben using the shipped screens — the cardio
card's calories ignoring the selected bar, and the calendar readout printing "50m" for fifty
minutes. Both have their own entries above.

**What the Dashboard looks like now.** Every widget is the same shape — a header that carries the
headline and is itself the collapse control, then a body holding the detail and any control that
changes it. Chips say `30d / 90d / 12m` and mean the same thing everywhere. Gym, cardio and alcohol
all draw the same bars from the same buckets. Borders are neutral, so the colour that remains
means something.

| | Phase | Shipped |
|---|---|---|
| A | the shell — whole header collapses, chips move into the body | `d990858` |
| B | one vocabulary — `30d / 90d / 12m`, persisted per card | `35a2557` |
| C | the chart component — `barChart.js` + `BarTimeline` | `dd958f7` |
| D | cardio and gym charts | `0fb30fa` |
| E | the activity calendar | `0d910f7` |
| F | neutral borders | `e15bd40` |
| — | loose ends — picker save, opt-in mismatch, dead card | `8b0bcfe` |

**All five audit findings closed.** The calendar is a real widget (E). Cardio sessions appear on it
(E). Chips speak one language (B). The collapse target went from ~24px to the whole header, 44px+
(A). Collapse is no longer an unexplained exception — cardio and gym gained bodies, so six of nine
fold and the three that don't have nothing to hide (D).

**Three decisions settled**, all recorded in the spec: windows are per-card and persisted (Ben's
call); the calendar gets tap-a-day rather than a week-strip; borders go neutral. The last two were
left to Claude and both followed the spec's own recommendation.

**Bugs found and fixed along the way**, none of them in the spec:

- Cardio sessions rendered *no dot at all* on the calendar, and nothing in the legend hinted at it.
  A session type missing from the colour map now falls back to a neutral dot rather than vanishing.
- Toggling any widget in the picker silently hid gym and cardio stats — the Dashboard defaulted them
  on while the picker defaulted them off, so the first toggle of anything wrote them `false`.
- The picker saved inside a state updater, a render-phase update React warns about.
- Cardio's empty state read "No sessions this week" whatever window was selected.
- `daysAgo(89)` on the gym card, the last place spelling a 90-day window differently.
- `CalorieBalanceCard.jsx`, imported nowhere, deleted.

**Testing.** 107 tests this morning, 182 tonight — all on pure functions in `src/lib`: the window
store, bar geometry, the shared timeline builder, and the calendar's day summary. Every phase also
went through a browser at 400px via a throwaway harness that stubs the Firebase-gated data context;
phase C's "nothing user-visible" claim was checked as byte-identical screenshots before and after.

**Left alone deliberately:** the alcohol card's tier-coloured border (it encodes streak milestone,
not decoration) and the schedule notice's blue (a call to action, not a stat card). Intensity-by-dot-
size and the calendar week-strip remain unbuilt and are still open if the month grid proves the
wrong shape in use.

---

## Dashboard loose ends cleared — 2026-08-21

Three small fixes after the widget system spec finished, shipped to `main` on Ben's instruction.

**The widget picker saved during render.** `toggleWidget` called `saveProfile` inside the
`setWidgets` updater — a render-phase update of a component above it, which React warns about, and
an updater that writes to storage can be re-run. The save now happens after the state is set.

**`CalorieBalanceCard.jsx` deleted** — imported nowhere, dead before this work started.

**Toggling any widget silently hid gym and cardio stats.** Found while verifying the first fix.
`Dashboard.showWidget` defaults a widget on (`prefs[key] !== false`); `WidgetPicker` kept an
`OPT_IN_KEYS` list defaulting `gymStats` and `cardioStats` *off*, from when they were new and
`MAX_WIDGETS` was tight. The Dashboard therefore rendered two cards the picker thought were off, and
the first toggle of anything wrote the picker's whole map and made them vanish. `OPT_IN_KEYS` is
gone: the picker defaults on, matching the Dashboard, and nine widgets against a cap of ten means
the limit argument no longer applies. A deliberate `false` is still respected.

Verified in the browser: nine drag handles, eight after one toggle off, nine after toggling back, no
React warnings. Lint clean, 182 tests, build green.

---

## Widget system phase F — neutral borders — 2026-08-21

Final phase of `docs/specs/betalog_widget_system_spec.md`, shipped to `main` on Ben's instruction.
The colour decision was left to Claude: **neutral borders**, which is what the spec recommended.

Five decorative outlines became `#e5e7ef` — training load (`#fde68a`), gym (`#c7d7fd`), cardio
(`#99e6d8`), both level cards (`#f5c9a8`) and weight (`#a7e6c6`) — along with the peach hairline
under the level cards' goal section. Training load's was the clearest case: yellow whatever the load
zone said, above a red "pushing hard" badge already carrying the meaning.

Colour now only appears where it means something: icon bubbles, chart bars, chips, level badges,
grade text, the BMI pill, calendar dots. Two borders keep theirs on purpose — the alcohol card's,
which encodes streak tier rather than decorating (and is already neutral with no milestone active),
and the schedule notice's blue, which marks a call to action rather than a stat card.

Verified by querying computed styles across every card in a browser: one distinct border colour on
the page. Lint clean, 182 tests, build green.

### The widget system spec is complete

All six phases shipped in one day. Every audit finding is closed:

1. ~~The activity calendar is not a widget~~ — phase E.
2. ~~The calendar does not show all activities~~ — phase E: cardio dots, legend entry, neutral
   fallback so a future type cannot vanish silently.
3. ~~Timeframe chips speak three different languages~~ — phase B: `30d / 90d / 12m` everywhere,
   persisted per card.
4. ~~The collapse affordance is small~~ — phase A: the whole header row, 44px+.
5. ~~Collapse exists on four of nine~~ — phase D: cardio and gym gained bodies; six of nine fold and
   the three that do not have nothing to hide.

Both rules hold: every widget is header-then-body, and a chip labelled `90d` means the same thing on
every card.

Known follow-ups, both pre-existing and neither a widget-system issue: `WidgetPicker.toggleWidget`
calls `saveProfile` inside its state updater (React render-phase warning), and
`CalorieBalanceCard.jsx` is imported nowhere.

---

## Widget system phase E — the activity calendar — 2026-08-21

Fifth phase of `docs/specs/betalog_widget_system_spec.md`, shipped to `main` on Ben's instruction.
The calendar-detail decision was left to Claude: **tap-a-day**, which is what the spec recommended —
smallest of the three options, answers "what happened when" directly, and leaves the week-strip
available if the month grid proves the wrong shape in use.

**It is a real widget.** `activityCalendar` joins `DEFAULT_ORDER`, `renderWidget` and `WIDGET_OPTS`,
and the hardcoded render after the Edit layout button is gone. It reorders, switches off and counts
against `MAX_WIDGETS` — 9 widgets defined against a limit of 10. Not an opt-in key: the calendar has
always been on screen, so it defaults visible and no existing user loses it. **Audit finding 1, the
biggest inconsistency on the screen, is closed.**

**Cardio finally appears.** `DOT_COLOR` and `TYPE_COLOR` covered gym, climb and hangboard only, so a
swim or a run left the day blank with nothing in the legend to signal it (**finding 2**). Cardio is
now teal, matching its card, with a legend entry — and a type in neither map falls back to a neutral
dot and cell instead of rendering as nothing, which is how cardio went missing unnoticed.

**Collapsed, it says something.** The header was the bare words "Activity calendar", failing the
declutter's first contract. It now reads `ACTIVITY 18 sessions August` over a per-type breakdown for
the month in view.

**Tap a day** and a line appears under the grid: "Wed 19 · Swim 45m", "Thu 4 · Gym 12 sets · 3 climbs
to V5 · 2 units". The text comes from `describeDay()` in `stats.js` — pure, 10 tests — which reads
grades off the right scale per discipline, counts only sent climbs towards the day's grade, skips gym
exercises marked not done, and names an unknown session type rather than dropping it.

Verified: lint clean, 182 tests (was 172), build green, and a browser run — the cardio-only day
renders and reads back, legend complete, 9 drag handles in edit mode, picker chip switches the card
off and persists.

Noticed and left for a follow-up: `WidgetPicker.toggleWidget` calls `saveProfile` inside the
`setWidgets` updater, a render-phase update that logs a React warning. It predates this phase.

Only F — colour — remains.

---

## Widget system phase D — cardio and gym charts — 2026-08-21

Fourth phase of `docs/specs/betalog_widget_system_spec.md`, shipped to `main` on Ben's instruction.
The two one-line cards gain bodies, built on phase C's `BarTimeline`.

- **Cardio** — minutes trained per bucket, in the card's teal, above the existing activity
  breakdown, kcal line and goal bars.
- **Gym** — sets per bucket, in the card's blue, and it becomes a proper collapsible widget:
  `WidgetShell`, `30d / 90d / 12m` chips, and a header carrying sessions, window and total sets.
  The "most-trained muscle group" line sits beneath, more useful next to a trend.

Both support tap-a-bar like alcohol: the summary line becomes that bucket's readout
("week of 3/8 · 1 session · 5 sets") and returns on a second tap.

`stats.js` gained `buildBucketScaffold(mode)` — the empty buckets for a window — extracted from
`buildAlcoholTimeline`, which now uses it, plus `buildValueTimeline(items, mode, valueOf)` as the
general form on top. All three charts therefore cover the same span and label their axes the same
way, asserted directly by a test comparing cardio's buckets to alcohol's key for key. The alcohol
timeline's own tests passed through the refactor untouched. `ALCOHOL_TIMELINE_MODES` and
`ALCOHOL_WINDOW_MODE` lost their prefix — neither belongs to alcohol any more.

**Audit finding 5 is closed.** Six of nine widgets fold; the three that do not — training load
(whose 7d:30d windows *are* the metric), coach tip (a sentence) and weight (a number) — have nothing
to hide, which is the rule the spec wanted made visible rather than explained.

One unplanned fix: the taller bodies exposed that cardio, gym and the two level cards centred their
icon against the whole card, leaving it level with the bars instead of the headline. Those three
moved to `items-start`, matching the spec's anatomy. Weight keeps centring — it has no body.

Verified: lint clean, 172 tests (was 165), build green, and a browser run — six widgets collapsed on
arrival, 30/13/12 bars across the windows on both new charts, correct tooltips and readouts, windows
persisting per card.

Only E (the calendar) and F (colour) remain, both still waiting on decisions.

---

## Widget system phase C — the chart component — 2026-08-21

Third phase of `docs/specs/betalog_widget_system_spec.md`, shipped to `main` on Ben's instruction.
Extraction only — the dashboard does not change by a pixel.

`AlcoholTimeline`'s bars are now something any widget can use, split in two:

- **`src/lib/barChart.js`** — the arithmetic, pure and testable. `buildBarGeometry(values, opts)`
  returns the scale, each bar's height, which bars are over the guideline, where the guideline line
  sits and which bucket carries the peak label; `labelledIndices(count, step)` moved here too,
  generalised from the alcohol card's mode-specific version.
- **`src/components/dashboard/BarTimeline.jsx`** — the rendering: bars, guideline, peak value label,
  tap-to-select, and both x-axis label styles (every nth bucket, or ends-and-middle where daily
  buckets are too many to label individually).

`AlcoholFreeCard` maps its buckets to `{key, label, fullLabel, value}`, passes its colours and
guideline in, and loses ~70 lines along with all of its geometry.

The tests went on the geometry rather than the component: vitest runs in `node` here with no jsdom,
and the numbers are the interesting part. 13 tests, several pinning behaviour that was implicit
before — the 3px floor under a tiny value, last-peak-wins when the maximum repeats, and the
guideline dropping out on an empty window.

Verified as invisible, not asserted to be: the alcohol card was screenshotted at 30d, 90d, 12m and
with a bar selected, then the pre-refactor card swapped back in and the same four shots taken again.
All four pairs byte-identical. Lint clean, 165 tests (was 152), build green.

Phase D — cardio and gym gaining bar bodies from this component — is now cheap, which was the point.

---

## Widget system phase B — one vocabulary — 2026-08-21

Second phase of `docs/specs/betalog_widget_system_spec.md`, shipped to `main` on Ben's instruction.

**Every timeframe chip now means the same thing** — the window of data being summarised. Cardio's
`7d / 90d` and alcohol's `30d / 12w / 12m` both become `30d / 90d / 12m`, defaulting to 90d. The
alcohol chips used to select bucket *granularity*, which is why `12w` sat beside cardio's `90d`
looking like the same control; the card now derives its bars from the window (30d → daily, 90d →
weekly, 12m → monthly) via `ALCOHOL_WINDOW_MODE` in `stats.js`. Weekly buckets went 12 → 13, because
a chip saying 90d has to cover 90 days and 12 Monday-aligned weeks only cover 84.

**Decision recorded: the window is per card, and persisted.** It lives in `profile.widgetWindow`
beside `widgetCollapsed`, so it syncs across devices and survives a reload — the level cards'
`90d / All time` included, which used to reset on every load. A single dashboard-wide window was
rejected: it takes away looking at 12 months of drinking beside 30 days of cardio. `lib/widgetWindow.js`
owns the options, defaults and validation (a stored window a card no longer offers falls back —
exactly what happens to anyone holding cardio's retired `7d`), with `hooks/useWidgetWindow.js` as the
component-facing wrapper. 14 new unit tests.

Gym's `daysAgo(89)` became `filterSessionsByDays(…, 90)`, the last place spelling a 90-day window
differently. Gym gets no chips until phase D gives it a body. Cardio's visibility gate moved from 90
days to 12 months, so the card is not hidden from the people its longest chip is for.

Verified: lint clean, 152 tests (was 138), build green, and a browser run confirming no `7d`/`12w`
chips remain, bar counts of 30/13/12 across the three windows, and the choices surviving a reload.

Phases C-F remain. C (extract the bar renderer) needs no decisions; E and F still do.

---

## Widget system phase A — the shell, properly — 2026-08-21

First phase of `docs/specs/betalog_widget_system_spec.md`, shipped to `main` on Ben's instruction.

**The whole widget header row is the collapse control.** `WidgetShell` renders the row as a
`<button>` with `min-h-[44px]`, so the tap target clears the touch threshold the old 16px chevron
(~24px with its padding) missed. The chevron is now a decorative `<span>`, lit on hover from the
row. Edit mode still renders a plain `<div>` — a tap meant for the drag handle must not fold the
card. This restores the full-row toggle `ActivityCalendar` had before declutter phase 2 replaced it
with the chevron, and gives the same affordance to the other four collapsible widgets.

**Timeframe chips moved into the bodies.** A button header cannot contain buttons, and the spec's
anatomy puts chips at the top of the body anyway, next to what they change. Cardio's `7d / 90d` and
alcohol's `30d / 12w / 12m` moved down; cardio's header gained a plain-text window label so a
collapsed card still says which window its count covers. `LevelCard` already worked this way.

Two fixes on the way past: the cardio empty state read "No sessions this week" whatever window was
selected, and `ActivityCalendar` still imported two chevron icons it no longer used.

Verified with lint, 138 unit tests, a production build, and a browser run at 400px (five headers
measuring 44-64px, each toggling from its far-left edge, edit mode showing no chevrons).

Phases B-F are still open. B needs the window-persistence decision; C (extract the bar renderer)
needs nothing and unblocks D.

---

## Cardio calorie bugs fixed — 2026-08-19

The 4 long-standing `stats.test.js` failures were two real bugs, not stale tests. Suite is green:
**107/107**.

**Effort slider was shifted one rung too hard.** `getMETRange` mapped effort 2 onto
`table[2]–table[3]` and effort 3-5 onto the same band, so Moderate and Hard returned *identical*
calories and everything below Hard was over-credited. Now each of the five rungs gives a distinct
band, anchored on the three tabulated intensities:

| Effort | Was (run) | Now (run) |
|---|---|---|
| 1 Easy | 7.0–9.0 | 5.6–7.0 |
| 2 Moderate | 9.0–12.0 | 7.0–9.0 |
| 3 Hard | 9.0–12.0 | 9.0–12.0 |
| 4 Very Hard | 9.0–12.0 | 12.0–13.8 |
| 5 Max | 9.0–12.0 | 13.8–15.6 |

Effort 4 and 5 extrapolate past the table, mirroring the shape `SPORT_EFFORT_MODS` already used for
sports — cardio and sport now respond to the slider the same way.

**Consequence worth knowing:** Easy and Moderate cardio sessions now report *lower* burn than they
did. That is the correction, not a regression — they were inflated. Calories are computed at display
time, so historical sessions re-render with the new figures; nothing stored changed.

**Fencepost in the run pace table.** `PACE_MET.run` gated the 10.5 MET band at 166 m/min but was
written `167`; 10 km/h is 166.67, so a bang-on 10 km/h run fell through to the 9.0 band. `167` → `166`.

Checked the other pace tables for the same class of error and left them alone deliberately: `cycle`
and `walk` thresholds sit just *below* their compendium band starts (16.1 km/h ≈ 268 m/min clears
267), so they are already generous rather than off by one. Their MET anchors are coarse against the
Compendium of Physical Activities, but that is an accuracy question with no documented spec behind
it — not something to change silently.

Committed straight to `main` on Ben's explicit instruction, against the `feature → preprod → main`
flow in CLAUDE.md. `npm test`, `npm run lint` and `npm run build` all pass. Not verified in the
running app — the change is pure functions with unit coverage.

---

## Feedback: shared Benjuicey Apps standard

Feedback across all of Ben's apps follows one standard — see the central docs in `benjuicey-apps/docs/`: **feedback-standard.md** (the standard) and **feedback-how-it-works.md** (end-to-end flow + how Claude triages submissions). Submissions from every app land in one shared backend, each stamped with the app's trigram.

- **This app's trigram:** `BTL`
- **Status:** ✅ **live since 2026-07-12.** The shared widget script is embedded in `betalog-react/index.html` with `data-no-button`, `appId: 'betalog'`, accent `#4f7ef8`. The Settings "Send feedback" button opens it via `window.BenjuiceyFeedback.open()` — this replaced the old `mailto:` link (which failed on devices with no configured mail client). Submissions land in the shared backend as `BTL-000x`.
- **Verified 2026-08-10:** Worker CORS allowlist includes `betalog.co.uk` / `www.betalog.co.uk` / `betalog.pages.dev` and is deployed (preflight returns `Access-Control-Allow-Origin: https://betalog.co.uk`). Widget mounts on the live site with the canonical categories `bug`/`content`/`request`/`general`, no console errors.
- **Note:** this app's own Firebase project (`betalog-340b3`) is for training data — feedback is separate and goes to the shared Worker.

---

## Calendar Worker deployed — 2026-08-19

Route A is **live**. `betalog-calendar` deployed to
`https://betalog-calendar.benjuicemcjuice.workers.dev` — the hostname the app already defaults to in
`betalog-react/src/lib/calendarFeed.js`, so no `VITE_CALENDAR_API` override is needed.

KV namespace `FEEDS` = `7b48f540f3d04fa4bf70898c2c58d430`, committed in `wrangler.toml` (not a
secret — without it nobody else can redeploy).

Verified against real Cloudflare KV, no phone needed:

- unknown token `GET` → `404` (routing + KV wired, nothing stored)
- `OPTIONS` with `Origin: https://betalog.co.uk` → `204`, origin reflected in
  `Access-Control-Allow-Origin`
- full round trip on a throwaway token → `PUT` `204`, `GET` `200` returning the stored VCALENDAR,
  `DELETE` `204`, then `404`. Test key removed.

Redeploy after a Worker change is just `cd workers/betalog-calendar && npx wrangler deploy`.

**iOS strips the alarms by default — 2026-08-20.** iOS turns **Remove Alerts** ON by default for
subscribed calendars (Calendar → the calendar → Subscription Details), which deletes every `VALARM`
as the feed is ingested. Events appear, reminders never fire, and nothing in the feed can change it —
the user has to turn that toggle off. The Settings copy now says so, because every iOS subscriber
hits this. Cost three on-device tests to find; ruled out silent mode, refresh lag, malformed output
and trigger encoding on the way.

**With Remove Alerts off, the alarm fires.** Confirmed on device 2026-08-20 — a "Glutes!!! — BetaLog"
notification at 13:40, from the subscribed feed. Route A is proven end to end: set a time in Plan,
subscribe once, and the Calendar app raises the reminder from then on.

**Confirmed on iOS — 2026-08-20.** Subscribed on the phone and the feed came through: a dedicated
"BetaLog Training" calendar, the routine rendered as `Glutes!!! — BetaLog` at 09:05-09:35, and the
`days[]` → `RRULE` expansion read back by iOS as "Repeats every week on Tuesday, Thursday and
Saturday". The `URL` property surfaced as a tappable betalog.co.uk link on the event. Route A is
end-to-end proven.

Free tier throughout — KV writes are capped at 1,000/day and this does one per schedule edit.

---

## Schedule reminders — Route A built 2026-08-19

The calendar feed works end to end. Set a time in **Plan → Schedule**, tap **Set up calendar
reminders** just below it, subscribe once on the phone — the Calendar app does the reminding from
then on, whether or not BetaLog has been opened. (Setup lived in the Settings sheet until the
declutter moved it beside the schedule on 2026-08-20.)

- **`src/lib/ics.js`** renders the feed in the app (22 unit tests); the Worker only stores and serves
  it. One tested implementation instead of two.
- **`workers/betalog-calendar/`** — `PUT`/`GET`/`DELETE /cal/<token>.ics`, KV-backed. **Not yet
  deployed**: needs `wrangler kv namespace create FEEDS`, the id pasted into `wrangler.toml`, and
  `wrangler deploy`. See its README.
- **Off by default, twice over**: no feed exists until it's enabled, and an entry with no time makes
  no alarm. No permission prompt anywhere — Route A needs none.
- **Times are floating** (no `TZID`), a deliberate deviation from the spec sketch: it avoids shipping
  a correct `VTIMEZONE` per zone and means 07:00 stays 07:00 while travelling. `tz` is still stored
  for Route B.
- **The token is the credential**, for reads and writes. 128 bits, revocable from Settings, kills
  every subscribed device at once. A leak exposes routine names and times — nothing else.
- **Verified in a browser** against a stand-in Worker: edits made in Plan reach the feed, clearing a
  time leaves a silent all-day event, deleting an entry removes its event, an unchanged schedule
  uploads nothing, and revoking 404s the URL.

**Next: live with it for a fortnight** before deciding whether Route B (web push) is worth its
platform constraints.

---

## Schedule reminders — step 1 built 2026-08-19

`ScheduleEntry` now carries an optional `remindAt` ("HH:MM" local) and `tz`, with a time picker per
entry on `ScheduleCard`. **One reminder per schedule entry, deliberately — not a daily digest.** Each
entry has its own time, which is what makes a morning *and* an evening reminder possible: hangboard
07:00 Mon/Wed/Fri and gym 18:30 Tue/Thu is two entries, two alerts.

- New `src/lib/reminders.js` — pure, no React imports, so the calendar-feed Worker can reuse it.
  14 unit tests in `src/lib/__tests__/reminders.test.js`.
- Clearing a reminder **deletes** `remindAt`/`tz` rather than nulling them — "no reminder" is an
  absence, which is what the `.ics` builder will test for.
- Dashboard's `ScheduleNotice` shows the time against each routine and sorts due-today by it.
- Known limits, both pre-existing: 3 entries max, and the same routine can't be scheduled twice — so
  "same routine, morning and evening" isn't expressible yet.

**This still doesn't send anything.** The next step is Route A: a Worker serving a private `.ics`.

---

## Schedule reminders — specced 2026-08-11

Ben asked whether the app could remind him on his phone to do his scheduled routines. Full spec:
`docs/specs/betalog_reminders_spec.md`. **Step 1 now built — see the entry above.**

Short version: two routes, staged deliberately.

- **Route A — a calendar feed.** A Worker serves a private `.ics`; the phone subscribes once and its
  own Calendar app does the reminding. No permissions, no Home Screen requirement, no Apple caveats,
  fires whether or not BetaLog has been opened in weeks. About an afternoon's work. **Build first.**
- **Route B — web push.** Service worker `push` handler, permission from a user gesture, subscription
  mirrored into KV, and a Cloudflare Worker on a Cron Trigger sending via VAPID. Note Node's
  `web-push` does **not** run on Workers — needs a WebCrypto library (PushForge or
  `@block65/webcrypto-web-push`). Several times the work.

**Prerequisite for both:** `ScheduleEntry` has `days[1–7]` but **no time of day and no timezone**.
Adding optional `remindAt` and `tz` is the first task either way; without `tz` a Worker running in
UTC is an hour out for half the year.

**Ordering is the point.** Route A first, then live with it for a fortnight and find out whether a
nudge actually changes behaviour, before committing to Route B's platform constraints.

**iOS constraint (Route B only):** push requires the app to be on the Home Screen — the Push API
isn't exposed to a Safari tab. Ben already has it installed. For everyone else the feature is
opt-in, feature-detected and off by default, so the failure mode is silence rather than breakage.

**Correction on the record:** an earlier note claimed the SVG `apple-touch-icon` meant iOS would show
a blank Home Screen icon. It doesn't — Ben's icon renders fine. No icon work needed, and it was never
a blocker.

---

## Milestones

| Date       | Milestone                          | Status |
|------------|------------------------------------|--------|
| 2026-03-22 | React scaffold + shell + nav       | ✅ Done |
| 2026-03-23 | Step 0 — Data foundation           | ✅ Done |
| 2026-03-23 | Step 1 — Exercise library          | ✅ Done |
| 2026-03-23 | Step 2 — Routines                  | ✅ Done |
| 2026-03-23 | Step 3a — Gym session logging      | ✅ Done |
| 2026-03-24 | Step 3b — History                  | ✅ Done |
| 2026-03-24 | Step 3c — Climb log                | ✅ Done |
| 2026-03-24 | Step 4 — Hangboard timer           | ✅ Done |
| 2026-03-25 | Step 5 — Dashboard                 | ✅ Done |
| 2026-03-25 | Step 5b — Profile & Weight Log     | ✅ Done |
| 2026-03-26 | Step 6 — AI Coach                  | ✅ Done |
| 2026-03-27 | Step 7 — Firebase auth + sync      | ✅ Done |
| 2026-03-27 | Step 8 — Friends & leaderboard     | ✅ Done |
| 2026-05-16 | Hangboard UX — grip diagram + inter-grip timer | ✅ Done |
| 2026-05-19 | Firebase auth iOS fixes — popup hang, standalone detection | ✅ Done |
| 2026-05-19 | Friends leaderboard — FriendsScreen with discipline toggle, detail view | ✅ Done |
| 2026-05-20 | Friends cards — peak primary, 90d secondary, leaderboard redesign | ✅ Done |
| 2026-05-22 | Cardio session type (swim/run/cycle/row/walk/yoga) | ✅ Done |
| 2026-05-27 | Gym log: add/remove sets per exercise during logging | ✅ Done |
| 2026-05-27 | Friends detail: All Time / Last 90 Days toggle + Proj/Flash sub-row | ✅ Done |
| 2026-05-29 | Health log — drink tracking, alcohol-free streak, calorie estimates | ✅ Done |
| 2026-05-29 | Gym stats + Cardio stats dashboard widgets | ✅ Done |
| 2026-05-29 | Cardio session editing + History audit | ✅ Done |
| 2026-05-29 | Climbing grade row switched to 90d data | ✅ Done |
| 2026-05-29 | Calorie balance widget (cardio burned vs drink kcal) | ✅ Done |
| 2026-05-29 | Sport cardio tile — replaces Yoga, 32 sports with MET-based calorie calc | ✅ Done |
| 2026-06-01 | Goals embedded into widgets — grade/weight/cardio goal progress bars in LevelCard/WeightCard/CardioStatsCard; CalorieBalance widget removed | ✅ Done |
| 2026-06-01 | Grade goal display — 90d current form + 90d send count at target grade, replaces meaningless 0%/100% bar | ✅ Done |
| 2026-06-02 | Weight edit decimal entry fix — NumericStepper now supports direct decimal input for fractional steps | ✅ Done |
| 2026-06-02 | Bug fix sweep (8 issues) — calorie MET bounds, empty date guard, negative distance guard, goal achievement deps, legacy weight key migration, friend code retry loop, sync debounce + no re-parse on write, Firebase error surfacing | ✅ Done |
| 2026-06-02 | Calorie calculator overhaul — corrected swim MET values (Compendium), stamp-on-save (no retro recalc), pace-based MET for run/cycle/row/walk, distance-based kcal/m for swimming (Pendergast 1977) | ✅ Done |
| 2026-06-21 | Alcohol indicator pip on activity calendar | ✅ Done |
| 2026-07-12 | Shared Benjuicey feedback widget — replaces mailto, submissions land as `BTL-000x` (verified live 2026-08-10) | ✅ Done |
| 2026-08-10 | Cloudflare Web Analytics live — manual JS snippet + SW cache bump; had been recording nothing for 5 months | ✅ Done |

---

## Build Order (data-first)

### ✅ Step 0 — Data foundation
- `src/lib/types.js` — JSDoc typedefs for all schema shapes
- `src/lib/storage.js` — single module owning all localStorage access; idempotent migration on every load
- `src/App.jsx` — DataContext + `useData()` hook; `Storage.load()` runs once on mount
- `betalog_data_model.md` — canonical data model, source of truth for all data structures

### ✅ Step 1 — Exercise library
- `src/lib/defaultExercises.js` — 89 exercises, canonical format, no equipment in names
- `src/hooks/useExercises.js` — CRUD + `toggleFavourite` + `seedDefaultExercises()`
- `src/components/exercises/ExerciseModal.jsx` — add/edit modal; name, category (muscle group), movementPattern, equipment, muscles, reps/time toggle, sets/reps/duration/rest, coaching notes, YouTube "How to" link
- `src/pages/Plan.jsx` — Exercises tab: search, category chips, favourites-first list, FAB

### ✅ Step 2 — Routines
- `src/hooks/useRoutines.js` — CRUD, filters to `type:'gym'`
- `src/components/routines/RoutineModal.jsx` — two-screen modal: exercise list with reorder + expand to set sets/reps/weight; searchable exercise picker
- `src/pages/Plan.jsx` — Routines tab unlocked

### ✅ Step 3a — Gym session logging
- `src/hooks/useSessions.js` — addSession, deleteSession, sorted newest-first
- `src/components/log/GymLogSheet.jsx` — slide-up sheet; pre-fills from routine or exercise defaults; set-level reps/weight editing; difficulty selector (1–5); notes; produces canonical Session object
- `src/pages/Log.jsx` — gym log entry point

### ✅ Step 3b — History
- `src/components/log/SessionCard.jsx` — gym / climb / hangboard card variants
- `src/components/log/SessionDetailSheet.jsx` — slide-up detail; edit (gym only, opens GymLogSheet pre-filled) + delete with confirm
- `src/pages/History.jsx` — date-grouped feed, empty state
- `Session` schema extended: `routineId`, `routineName`, `SessionExercise.trackingType`
- `GymLogSheet` updated: stores `routineId`/`routineName`, accepts `initialSession` for edit mode
- `useSessions` updated: `updateSession(id, updates)`

### ✅ Step 3c — Climb log
- `src/components/log/ClimbLogger.jsx` — inline logger; discipline selector (stays selected), grade chips (resets after log), outcome buttons (tap = log), running climbs list with remove, session feel + notes + save
- `src/pages/Log.jsx` — restructured with Train/Climb/Hang mode switcher (segment control); Train wraps existing routines/exercises tabs + GymLogSheet unchanged
- `src/components/log/SessionCard.jsx` — ClimbCard derives discipline badge from individual climbs; handles mixed sessions ("Mixed" badge, purple)
- Mixed disciplines allowed per session; `session.discipline` = common discipline or null if mixed; grade system per climb (V/French)

### ✅ Step 4 — Hangboard timer
- `src/hooks/useHangRoutines.js` — CRUD for hangboard routines (type:'hangboard' filter)
- `src/components/routines/HangRoutineModal.jsx` — create/edit routines; grip list with expandable inline editor; two selects per grip: Fingers + Grip Type (matching original app); exports constants for reuse in Log
- `src/components/log/HangboardTimer.jsx` — full-screen timer; phase state machine (preview→ready→hanging→rep-rest→set-rest→done); Pause/Resume, Skip, End & Save, Discard; Web Audio API sounds (no files — oscillator synthesis); last-3-seconds warning ticks on both hang and rest phases; done screen with session feel + notes + date
- `src/pages/Plan.jsx` — Routines tab now grouped: Training (blue) / Hanging (purple) / Climbing coming soon (orange); inline "New" buttons per section; separate Hang tab removed
- `src/pages/Log.jsx` — Hang mode: Routines sub-tab + Free Hang sub-tab (inline grip/timing setup → timer)

### ✅ Step 5 — Dashboard
- Quick stats strip: weekly streak (with best record), sessions this week, total
- Training load card: ACWR-inspired acute/chronic comparison, zone labels, explainer text
- Activity calendar: monthly grid, prev/next nav, colour-coded by type, scheduled days in grey, collapsible
- Weight/BMI card: conditional on profile toggle, 30d trend
- Schedule notice: due today / next upcoming

### ✅ Step 5b — Profile, Weight Log & Schedule
- `useProfile`, `useWeightLog`, `useSchedule` hooks
- Profile tab in Plan: weight input → upserts today's weight log entry, BMI auto-calc, weight trend, goals, dashboard toggle
- Weight entries inline in History feed with edit/delete
- Schedule: up to 3 routines × days-of-week, lives in Routines tab, shown on dashboard calendar + notice
- Settings cog on Plan tab: Name + Height (rarely changed)

### ✅ Step 6 — AI Coach
- 5th nav tab (Coach, orange accent) with full chat UI
- 4 personas: Jonas Ridge, CrankMaster Chad, Dr Marina Sorel, Geoff — switchable, persisted
- Groq API (llama-3.3-70b-versatile) with inline key management
- Auto-builds session context from last 14 days + athlete profile
- Dashboard coach tip widget — daily cached one-liner, toggleable from Coach tab

### ✅ Step 7 — Firebase
- Firebase project `betalog-340b3` (Spark plan, europe-west2)
- Auth: Google sign-in + email/password, login screen, sign-out in Settings
- Firestore sync: write on every save, pull on login, merge cloud → local
- Security rules: user-scoped read/write (`users/{userId}`)
- `Storage` adapter extended with `syncToFirestore`, `pullFromFirestore`, `mergeFromCloud`
- `setDataAndSync` wrapper ensures all hook saves trigger cloud sync

### ✅ Step 8 — Friends
- Friend codes: unique `BL-XXXXX` per user, stored in `friendCodes/{code}` index
- Add/remove: bidirectional linking via friend code entry
- Public profile: `users/{userId}/public/profile` — displayName, boulder/rope levels, streak, recent sessions
- Friends sheet: slide-up from header Users icon — code display, add input, friend cards with stats
- Firestore rules: public profile only readable by friends, friend code index readable by any auth user
- Refactored grade/streak logic into `src/lib/stats.js` (shared by Dashboard, ClimbingStats, storage sync)

---

## Planned — Step 9: Buddy Comparison & Friend Activity

*Not next, despite the heading this carried until 2026-09-12. The current project is the grade
pyramid — see the open items. The finished data-layer work for this sits on `step9-wip`, which
branched on 2026-07-12 and is now **158 commits** behind `main`, so picking it up is a rebase first
and a decision about whether it is still wanted.*

### Buddy comparison
Tap a friend card in FriendsSheet → slides into a side-by-side comparison view (same sheet, new panel). Left column = you, right column = them. Compares: consistent grade, peak, flash, 90d current (boulder + rope), streak, session volume, discipline breakdown. All data already available from public profiles — no new Firestore reads. Back arrow returns to friend list.

### Friend activity feed on Dashboard
- **Follow toggle** (bell icon) on each friend card in FriendsSheet — stored in localStorage, no Firestore change needed
- **On app load**, for each followed friend, fetch public profile and compare latest session date against a `lastSeenPerFriend` localStorage key
- **Dashboard "Friend Activity" card** showing new sessions since last visit, e.g.:
  - "Jamie — 5 boulder climbs, topped V6 · 3h ago"
  - "Sarah — 8 rope climbs, topped 7a · yesterday"
  - "Mike — Hangboard, 4 grips · 2d ago"
- Tapping an entry opens the buddy comparison view
- **Enrich public profile `recentSessions`** — add `topGrade` per session so the dashboard card can show it
- **Seen marker** — once dashboard is viewed, mark updates as seen so they don't repeat
- No Firestore real-time listeners (keeps Spark plan costs at zero). Lightweight poll on app open only.

### Expand public profile
Add to `recentSessions` entries: `topGrade` (highest grade in that session). Add `sessionsThisWeek`, `sessionsThisMonth`, `totalSessions` counts for the comparison view.

---

## ✅ Dashboard widget fixes — 2026-05-29

- Goals widget now toggleable in Plan → Profile (added to `WIDGET_OPTS`, wrapped in `showWidget('goals')`)
- WeightCard shows active weight goal target + distance to go (Goal: X kg · Y.Y kg to lose/gain/on target)
- Removed stale `showWeightOnDash` legacy guard from `WeightCard`
- MAX_WIDGETS raised 4 → 5

## ✅ Health Log — 2026-05-29

- `DrinkEntry` type + `drinkLog` key in `types.js` and `storage.js` (load, save, SYNC_KEYS, mergeFromCloud)
- `useDrinkLog.js` hook (addEntry computes UK units, deleteEntry, sorted newest-first)
- `calcAlcoholFreeStreak` in `stats.js` — counts consecutive alcohol-free days from today backwards
- `DrinkLogSheet.jsx` — slide-up sheet: type chips (Beer/Cider, Wine, Spirit, Other), quantity stepper (0.5 steps), volume + ABV inputs, live units preview (green/amber/red), note, date
- **Health tab** added to Log page — weight section (log/update today's weight) + alcohol section (today's drinks list + Add drink button)
- **AlcoholFreeCard** dashboard widget — days → weeks → months display, green Droplets icon, toggleable
- `Alcohol-free streak` added to `WIDGET_OPTS` in ProfileTab
- Drink entries appear inline in History feed (DrinkRow with Droplets icon + units colour-coded + delete)


## ✅ Firestore user audit — 2026-05-29

**Report:** `docs/ops/firestore_user_audit_2026-05-29.md`

- 19 user docs total; 10 ghost accounts (signed in, no data)
- 1 confirmed real external user: Dave of Knowle West (2 climb sessions, last 2026-05-20)
- "Another tester" (3 climb sessions to 2026-05-19) — identity unknown, worth asking
- All external sessions are climb-only; nobody outside Ben has tried gym/hang/goals/AI coach
- Ben's main account: 40 sessions, 14 weight entries, 3 goals, last active 2026-05-28
- Spark plan usage well within free limits at current scale
- Onboarding drop-off: 53% of sign-ups bounced with no data logged

---

## ✅ Calorie burn estimates for cardio sessions — 2026-05-29

**Spec:** `docs/specs/betalog-calorie-tracking-spec.md`

- MET tables added to `stats.js`: `MET_SWIM` (5 strokes × 3 effort bands), `MET_CARDIO` (swim/run/cycle/row/walk)
- `getMETRange(activity, strokeType, effort)` — returns `{ low, high }` MET values for the effort band
- `estimateCalories(metRange, weightKg, durationMins)` — returns `{ low, high }` kcal range
- `cardioStrokeType` field added to `Session` typedef and saved in `CardioLogSheet`
- Stroke type chip selector added to CardioLogSheet (Swim only): General / Breaststroke / Front Crawl / Backstroke / Butterfly
- `SessionDetailSheet` — `CardioDetail` looks up most recent weight ≤ session date via `useWeightLog`, computes and displays kcal range as "Est. Burn ~X–Y kcal"; stale weight (>14 days) shows warning icon; no weight → prompt to log in Health tab
- Stroke type displayed inline in the Activity chip when non-general

## ✅ Drink calories — 2026-05-29

- `kcal` field added to `DrinkEntry` typedef (derived, stored not re-derived)
- Formula: `units × 56 × multiplier` — multiplier: beer/cider 1.4, wine 1.15, spirit/other 1.0
- `useDrinkLog.addEntry` computes and stores `kcal` on every new entry
- `AlcoholFreeCard` on Dashboard now shows "this week: ~X kcal from drinks" sub-line (last 7 days; only shown when at least one entry has kcal — backward-compatible with old entries)

---

## ✅ Codebase health audit + tidy-up — 2026-06-01

Full audit of the React codebase. Produced `docs/guides/codebase_health.md` with 10 prioritised items. All actionable items completed same session.

- **ESLint** — installed, configured, 53 errors → 0 errors (13 acceptable HMR warnings remain)
- **JS style** — Dashboard.jsx and App.jsx converted to modern JS (`const`/`let`, arrow functions) as part of splits below
- **Dashboard.jsx split** — 1261 lines → 78 lines; 12 components extracted to `src/components/dashboard/`
- **App.jsx split** — 743 lines → 110 lines; `LoginScreen` → `src/components/auth/`, `SettingsSheet` → `src/components/layout/`
- **utils.js** — filled out with `barlow`, `daysAgo`, `capitalise`, `fmtDuration`, `fmtDist`, `sessionDistKm`, `jsToScheduleDay`
- **Vitest smoke tests** — 43 tests for all pure functions in `stats.js`; `npm test` added as a script
- Confirmed `CardioLogSheet` already stores `cardioKcalLow`/`cardioKcalHigh` at save time (P3a was pre-done)
- Confirmed `ClimbLogger` already captures `session.location` (P4c was pre-done)
- Admin security model documented as known Spark-plan trade-off (no Cloud Functions available)

---

## Planned — Admin page (spec TBD)

A private `/admin` route accessible only to a hardcoded admin UID (benjuice/Ben's Firebase UID). Lets the admin browse user data without going into the Firebase Console directly.

**Rough scope (to be specced):**
- Route guard: check `currentUser.uid === ADMIN_UID`, redirect home if not
- User list: display name, email, session count, last active date, grade level
- User detail: drill into a specific user's full data — sessions, weight log, goals, friend connections
- Usage summary: total users, MAU (monthly active), DAU, top grades across the user base
- Useful for: spotting bugs in real data, understanding how features are actually used, onboarding gym partners

**Notes:**
- All data already exists in Firestore under `users/{uid}` — admin page just needs elevated read access
- Firestore rules will need an admin bypass rule: `allow read: if request.auth.uid == "ADMIN_UID"`
- Keep it simple and internal — no fancy UI needed, just readable tables

---

## Planned — Dashboard widget expansion + 90-day window

### Drink calories — ✅ Done 2026-05-29
`kcal` on DrinkEntry + weekly sub-line on AlcoholFreeCard (Widget option A). See completed milestone above.

### Cardio widget — ✅ Done
`CardioStatsCard`, toggleable via the `cardioStats` widget key. Original plan:
- Shows last 90 days: total cardio sessions, breakdown by type (swim/run/cycle etc.)
- Key stats per dominant activity: total distance or duration, e.g. "8 swims · 14.2 km"
- Toggleable via `WIDGET_OPTS` key `cardioStats`
- Implementation: pure derived from `sessions` filtered to `type === 'cardio'` and last 90 days

### Gym/exercise widget — ✅ Done
`GymStatsCard`, toggleable via the `gymStats` widget key. Original plan:
- Shows last 90 days: gym session count, total sets logged, most-trained muscle group
- e.g. "12 sessions · 186 sets · Back heavy"
- Toggleable via `WIDGET_OPTS` key `gymStats`
- Implementation: filter `sessions` to `type === 'gym'`, aggregate exercise categories

### 90-day window for all widgets
Currently the training load, level cards, and other widgets use a mix of all-time and rolling windows.
Proposal: make the **default recency window for all stat-based widgets 90 days**, with "all-time peak" shown as secondary where relevant (climbing cards already do this).

- Training load: already uses 7d acute / 30d chronic — keep as-is (it's a relative metric)
- Climbing level cards: already show 90d current + all-time peak — keep as-is
- Gym/cardio widgets (new): 90d by default
- Goals widget: not time-windowed (shows active goals regardless) — keep as-is
- Alcohol-free streak: by definition rolling from today — keep as-is
- Coach tip: not time-windowed — keep as-is

**Action when implementing gym/cardio widgets:** use `filterSessionsByDays(sessions, 90)` as the default input. No changes needed to existing widgets.

### Boulder widget — 90d secondary level not updating (RESOLVED — not a bug)
Investigated 2026-05-29 via Firestore REST query on the test account (vfipIiWIrIWKXOM1YnUvOdjIDu32). All boulder sessions for this account were within the last 90 days — so all-time and 90d stats are identical. The `samePeak` check in `LevelCard` correctly suppresses the 90d tag when both produce the same level. Working as designed. The tag only appears when all-time and 90d diverge (e.g. an old high-water mark is outside the 90d window).

### Rope widget — 90d data not appearing (RESOLVED — working correctly)
Same account: rope data spans 2026-02-04 (7a+, 7a — outside 90 days) and 2026-05-29 (6a, 6a+, 6b — inside 90 days). All-time includes the 7a+ sessions; 90d only sees the 6a/6a+ data. Different underlying grades → `samePeak` is false → 90d tag shows as "Intermediate | 90d Intermediate". Both widgets working correctly. The rope tag appearing while the boulder tag is hidden is explained entirely by data distribution across the 90d boundary.

### Climbing level cards — Project/Consistent/Flash row is all-time only
Currently the level cards show all-time peak as primary + 90d level as secondary (only when different). However the **Project / Consistent / Flash grade row beneath is always all-time** — it doesn't reflect recent form. Consider switching that row to 90d data so it shows what you're actually climbing right now, with all-time grades moved to a secondary/tooltip position. Decision needed: does "Project V7" mean your all-time project or what you're projecting this season? Lean towards 90d for the grade row to match the "current fitness" intent of the widget.

---

## Planned — Calorie balance view (cardio burns vs drink intake)

Make calorie data comparable across activity types so it's easy to see the full picture — and so Groq can analyse it.

**Concept:** calories burned (cardio sessions) vs calories consumed (alcohol). Eventually expandable to food/nutrition if that's ever added.

**Data already available:**
- Cardio sessions: `estimateCalories` returns `{ low, high }` kcal burn range — not yet stored on the session, only computed on display
- Drink entries: `kcal` stored at log time

**Implementation steps:**
1. **Store kcal estimate on cardio sessions** — add `cardioKcalLow` + `cardioKcalHigh` to Session. Compute at save time in `CardioLogSheet` using `getMETRange`/`estimateCalories` + most recent weight at that date. Requires weight lookup at save time (pull from `useWeightLog`). If no weight, store null. Re-computation can happen if weight is logged retroactively (probably not worth the complexity — just store at log time and show a "—" if missing).
2. **Weekly calorie balance widget** — a dashboard card showing last 7 days:
   - Burned: sum of `cardioKcalLow`–`cardioKcalHigh` across cardio sessions (show midpoint or range)
   - Consumed (drinks): sum of `drinkEntry.kcal`
   - Balance: burned − consumed (positive = net burn)
   - Toggleable via `WIDGET_OPTS` key `calorieBalance`
3. **Groq context** — include weekly calorie balance in the coach context object so it can factor in energy availability, recovery, and training readiness.

**Notes:**
- Accuracy is directional, not medical-grade — same caveat as current kcal range display
- Food logging is out of scope; this is purely activity + alcohol
- Could expand to show a simple bar chart (calories in vs out per day over 7 days) as a future enhancement

---

## Planned — Groq coach focus mode

Currently the AI coach always analyses the full picture (climbing, gym, cardio, health). Add a focus selector so the user can direct the coach's attention to a specific area.

**Focus options:**
- **Climbing** (default) — grade progression, technique, project tips, climb-specific training
- **Exercise** — gym session volume, muscle balance, strength trends, routine suggestions
- **Cardio** — swim/run/cycle distance/duration trends, effort distribution, improvement tips
- **Health** — weight trend, alcohol units, calorie balance, sleep/recovery cues (available data only)
- **Summary** — full overview across all areas, highest-level weekly/monthly snapshot

**Implementation:**
- Add a focus tab strip or chip selector at the top of the Coach page (above the persona selector, or replace the current persona strip layout)
- `buildContext()` in `Coach.jsx` already assembles the data object passed to Groq — add a `focus` param that:
  - Trims the context to the relevant data slice (e.g. cardio focus only sends cardio sessions + weight)
  - Prepends a focus instruction to the system prompt: e.g. "Focus your analysis on the user's cardio training. Other data is provided for context only."
- Default focus = 'climbing' (no behaviour change for existing users)
- Persist the last-used focus in `profile.coachFocus` so it's remembered across sessions

---

## ✅ Cloudflare Web Analytics — 2026-08-10

Live on betalog.co.uk. Cookieless, so **no consent banner needed**. Full detail in `logs/2026-08-10.md`.

The site had been registered in Web Analytics for ~5 months and recorded **nothing**, due to two faults:
1. RUM was set to *"Enable, excluding visitor data in the EU"* — UK traffic routes via Cloudflare Manchester, which that exclusion covers, so the beacon was never served to the actual audience.
2. After switching to plain "Enable", auto-injection still never fired (absent from live HTML across ~36 min of polling; not edge cache, headers near-identical to `whatadisaster.uk` which auto-injects fine on the same account). Cause unknown.

Resolved with the **manual JS snippet** (`Enable with JS Snippet installation`), as `whatadisaster.pages.dev` already does:
- `betalog-react/index.html` — beacon snippet alongside the feedback widget
- `betalog-react/public/sw.js` — `CACHE_NAME` bumped v1 → v2. **Required:** the worker precaches `/index.html` and only purges old caches on a name change, so returning users would otherwise never receive the beacon.

⚠️ **If the beacon ever needs re-adding or the token changes, remember to bump `CACHE_NAME` again** — otherwise it silently won't reach existing users.

**Follow-up still open:**
- Update `docs/specs/betalog_privacy_spec.md` to describe the cookieless analytics — the privacy statements are now inaccurate (What a Disaster had to correct its disclaimer for exactly this reason)

---

## Open items → `BACKLOG.md`

**The to-do list moved out of this file on 2026-09-12.** Everything outstanding — what it is, who
can do it, and what it is blocked on — is one table in [`BACKLOG.md`](BACKLOG.md).

This file is narrative from here on: what happened, why, and what it cost. That split is the
[Benjuicey Apps backlog standard](https://github.com/BenjuiceMcJuice/Benjuicey-apps/blob/main/docs/backlog-standard.md),
and it exists because this file had grown to 1,660 lines with the backlog two-thirds of the way down
and a note near the top telling readers to *search* for it. Status written in several places drifts:
an audit on 2026-09-12 found six standing claims wrong at once, two of them hiding live problems.

The sections below this one describe **designs for things not yet built**. They are kept as
reasoning, not as a to-do list — the backlog rows that point at them are BTL-B20 to BTL-B23.

## Planned — Dashboard widget consistency

Full spec: **`docs/specs/betalog_widget_system_spec.md`**.

The declutter fixed *where things live*. This is about the widgets **behaving like each other**. Audit
of all nine found the differences are accidental, not designed.

**The five findings:**

1. **The activity calendar is not a widget.** Absent from `DEFAULT_ORDER` and `WIDGET_OPTS`, rendered
   hardcoded after the Edit layout button — unorderable, un-hideable, doesn't count against
   `MAX_WIDGETS`, yet carries a collapse chevron so it looks like one.
2. **The calendar omits cardio entirely.** `DOT_COLOR` has gym, climb and hangboard only, so a swim or
   a run renders no dot and the legend never mentions it.
3. **Timeframe chips speak three languages** — alcohol's `30d/12w/12m` is bucket granularity,
   cardio's `7d/90d` is window length, level's `90d/All time` is window vs everything. Identical-looking
   chips, different concepts.
4. **The collapse target is ~24px** (16px icon, `p-1`), well under the ~44px touch guideline — and
   `ActivityCalendar` used to use its whole header row until declutter phase 2 replaced it with the
   small chevron. A regression I introduced and didn't notice.
5. **Collapse is on four of nine**, by an invisible rule ("has a body worth hiding").

**Two rules:** every widget is the same shape (header carries the headline *and* is the tap target;
body carries detail and any control that changes it), and one vocabulary for time (`30d` means the
same thing everywhere — the window summarised, never bucket size).

**Phases:** A shell + tap target · B one vocabulary · C extract the bar renderer from `AlcoholTimeline`
· D cardio and gym charts · E calendar becomes a real widget with cardio, a collapsed headline and
tap-a-day detail · F colour. Only D depends on C.

**Open decisions:** window persistence (per-card local, per-card stored, or one dashboard-wide
window), colour (family of accents vs neutral borders), and how far the calendar detail goes. Phase A
depends on none of them.

---

## Planned — AI coach output review: diet review + mini plan

Review what the AI coach actually gives back and broaden it beyond commentary on past sessions.

**To review:**
- Audit the current coach output across all 4 personas — is it analysis-only, or does it give the user something actionable to *do next*?
- Check what `buildContext()` in `Coach.jsx` currently sends (it already has climbing, gym, cardio, weight, drink log)

**Candidate additions:**
- **Diet / nutrition review** — we already hold weight log, drink units + kcal, and cardio calories burned. Could give a review of calorie balance, alcohol intake vs training load, and weight trend against the active weight goal. Needs a decision on how far to go: commentary on existing data only, vs asking the user to log food (much bigger scope — new data type).
- **"Mini plan"** — a short, concrete output the user can act on: e.g. next 7 days of suggested sessions, or 3 focus points for the coming week, derived from goals + recent volume + rest days. Distinct from the existing schedule feature (which is user-authored) — this would be coach-generated.
- Consider pairing with the **coach focus mode** above (a "Health/Diet" focus and a "Plan" focus fit naturally as focus options rather than separate features)

**Open questions:**
- Does the mini plan get persisted (so it survives a reload / can be ticked off), or is it just chat output?
- Diet review without food logging risks being thin — is drink + weight + cardio enough to say anything useful?

---

## Planned — Information architecture declutter

Full plan: **`docs/specs/betalog_ia_declutter_spec.md`**.

Plan and Dashboard grew by addition, so the same fact now lives in more than one place and the
Dashboard is one long scroll. Two rules drive the whole thing:

1. **Plan is where you change things, Dashboard is where you read them.** A read-only readout on a
   Plan tab is a deletion candidate; an editor on the Dashboard becomes a link.
2. **One fact, one home.** Two screens computing the same number means one gets deleted, not
   restyled — and shared maths lives in `stats.js`.

**Audit found:** grade stats duplicated between `LevelCard` and `ClimbingStats`; weight/BMI
duplicated between `WeightCard` and `ProfileTab`, with the category thresholds implemented twice;
`GoalsWidget.jsx` dead (imported nowhere). `ScheduleNotice` vs `ScheduleCard` is *not* duplication —
that is rule 1 working.

**Plan tabs become** `Schedule | Routines | Exercises | Profile` — schedule promoted out of the top
of Routines, calendar-reminder setup moved beside it from the Settings sheet. Not a 6th bottom-nav
tab: five items at `flex-1` already, a sixth is ~62px wide on a phone.

**Widgets get one shell** — header with the headline number always visible, collapsible body,
collapse state persisted in `profile.widgetCollapsed` next to `widgetOrder`. Chart-heavy widgets
default collapsed. That last part is load-bearing: moving the grade charts to the Dashboard only
declutters if they arrive collapsed, otherwise the scroll just moves house.

**Phases:** 0 invisible tidy · 1 Plan tabs · 2 widget shell · 3 dedup. Only 3 depends on 2.

---

## Deferred ideas

- **Weight as % bodyweight** — when a non-zero weight is set on an exercise or routine, show a small inline note converting it to % of the athlete's bodyweight (e.g. "+10kg · 14% BW"). Requires athlete profile bodyweight to be set (`AthleteProfile.weightKg`). Display only — no new data stored. Good place: below the weight input in `ExerciseModal` and `RoutineModal`, and on the routine row summary line.

- **Climb session location (free text)** — add a nullable `session.location` string to climb sessions. Captured once at the ClimbLogger save screen (one input, optional). At save time, the location is denormalised onto every `Climb` object in the session — so each climb carries its location for analytics, even though the user only entered it once. This enables per-climb location comparisons: flash rate at Redpoint vs Depot, grade calibration across venues (sandbagged vs featherbagged), your consistent ceiling per centre. When Firebase launches, `session.location` (free text) maps to `session.centreId`, and the same centreId is stamped on each climb. Free-text string stays as display fallback for outdoor/unmatched sessions. Do this before Firebase — every session logged without it is permanently context-free.
