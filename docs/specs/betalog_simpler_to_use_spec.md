# BetaLog — Simpler to use

*What it specifies: changes that make the app quicker at the wall and easier to read afterwards,
then a short list of new features. Build status is in `BACKLOG.md` (BTL-B180 for the steps here,
BTL-B176 to B179 for the faults in §2).*

**Written:** 2026-12-22

> Ben, 2026-12-22: *"what kind of improvements to this app can you think of in terms of how it works
> now in terms of simplicity / ease of use or extra functionality (lesser factor)"*

---

## 1. The short version

The climbing model underneath (pyramid, goals, forecast) is the strong part. What holds the app back
is **how many taps it takes to feed it, and how little it says back when you do.**

| | Step | What you get | Size |
|---|---|---|---|
| **0** | Fix the faults found (§2) | The app stops saying things that are not true | Small |
| **1** | A faster climb logger (§3) | About a quarter fewer taps, mistakes fixed in place, *Done* always in reach | Medium |
| **2** | A recap when you finish (§4) | Every session ends with what it changed, not *Session saved* | Medium |
| **3** | The Dashboard opens on climbing (§5) | Today and your grades on the first screen | Small |
| **4** | Start from last time (§6) | Gym, hang and cardio open on what you did last | Medium |
| **5** | A History you can find things in (§7) | Months, filters, search | Small |
| **6** | A first session that starts itself (§8) | A new account goes from sign-in to a logged climb without guessing | Small |

If only one gets built, build **step 1**. It is the screen used most, with cold hands, between goes.
Step 2 is what makes logging feel worth it.

Extras are in §9. What to leave alone is in §10.

### How this was checked

The app was run in the `dev/` harness at 390 × 844 with a made-up seven-month log (124 sessions),
and again with an empty account. Taps and positions below were measured there; faults were confirmed
in the code. It was not tested on a phone, and no climbers were asked. The 2026-10-11 review already
covered weight and tone, so this one is mostly about flow.

---

## 2. Step 0 — The faults found on 2026-12-22

| Row | What it said | What was true | Where |
|---|---|---|---|
| B176 | *Max Hangs · ~1 min* | The timer runs **32 minutes**. Only hanging is counted, not rest. 7:3 Repeaters says ~6 and runs 23; Sub-Max says ~3 and runs 11 | `Log.jsx:472`, `Plan.jsx:432` |
| B177 | *Due today: Climbing session* | Still there after today's session is logged and finished | `ScheduleNotice.jsx` |
| B177 | Shameometer: *nothing scheduled* | Shown under *Due today* on the same screen. The score leaves today out on purpose; the words do not say so | `ShameometerCard.jsx:180` |
| B178 | *Thu 17 Dec* in History | No year, so two Decembers look the same | `History.jsx` `groupLabel` |
| B178 | *Build one in Plan → Hang* | There is no Hang tab. It is Plan → Routines | `Log.jsx:466` |
| B178 | The Settings cog | Has no name for a screen reader; the other header buttons do | `Nav.jsx` |
| B179 | *31 wk* and *30w streak* | Two streaks. The Dashboard counts any session, Friends counts climbing only; neither says which | `QuickStats.jsx`, `stats.js:305` |

**Fixes.** B176: one pure `routineSeconds(grips)` in `lib/hangTimer.js` that walks the timer's own
states, used by both lists, so the label cannot drift from the timer. B177: a due item that is done
today shows a tick (*Climbing session ✓*), using the `indexSessionsByFamily` index the score already
uses; the Shameometer row reads *today counts from tomorrow*, or *first one is Sunday* when the first
is later in the week. B179 needs a choice (§12, Q4).

---

## 3. Step 1 — A faster climb logger

### 3.1 What is slow

- **Every climb is two taps, even the same grade again.** The grade clears after each one. Three
  tries and a send on one V4 is 8 taps.
- **18 grades are offered and most are never used.** The outcome buttons sit under three rows of
  chips that run to V17.
- **A wrong tap can only be deleted.** Send instead of Flash means ✕, grade, outcome. The ✕ is
  22 × 22 px, and it deletes with no way back.
- **The end of the session moves away.** The list grows by a row per climb. At 15 climbs *Done*
  is 1,437 px down, nearly two screens.

### 3.2 What it becomes

```
┌───────────────────────────────────────────────┐
│ [ Boulder ]   [ Lead ]   [ Top Rope ]         │
│                                               │
│   V1      V2      V3     [V4]     V5          │  your grades, bigger
│   V6      V7      All ▾                       │
│                                               │
│ [ Flash ]  [ Send ]  [ Repeat ]  [ Attempt ]  │
│                                               │
│ Added V4 · Attempt                       Undo │
├───────────────────────────────────────────────┤
│ 15 CLIMBS · Best V4                 Show all  │
│ V4  Attempt                                   │
│ V4  Attempt                                   │  the last three
│ V3  Flash                                     │
├───────────────────────────────────────────────┤
│ Feel · venue · notes · date            [Done] │
└───────────────────────────────────────────────┘
```

**a. The grade stays picked.** The next climb at the same grade is one tap. The made-up
ten-climb session used for testing goes from 20 taps to 15; three tries and a send goes from 8 to 5.
Since the outcome buttons are then always live, a second tap within 400 ms is ignored, and *Undo*
covers the rest.

**b. Your grades first.** One or two rows instead of three, from three grades below your base to
two above your best, in ladder order. *All* opens the full ladder and stays open until *Fewer*. Never fewer than seven; with no
log, V0 to V6 or 4 to 6b+. After a long break the whole log stands in for the last 180 days. The
session being logged is not read, so a new best never moves the buttons mid-session; a grade used from
*All* keeps its button. Fewer chips means they can be 44 px tall, up from 34.

**c. Tap a climb to change it.** The row opens with the four outcomes, − and + for the grade, and
*Remove*. The 22 px ✕ goes. Removing the only climb of a session being continued deletes the session and
closes the form, so that one asks first.

**d. The list folds to the last three.** *Show all* opens it. *Done* stays in about the same place
whether it is climb 3 or climb 30.

### 3.3 What does not change

One row per climb (Ben's model, BTL-B9). Save on every tap. *Done* still needs a feel. The stored
data is identical, so every reading built on it is untouched. The History edit sheet uses the same
form and gets all of this too.

### 3.4 Build and check

`ClimbLogger.jsx`, plus a pure `gradeWindow(sessions, discipline)` in `lib/gradeWindow.js` with tests: no log, thin log, base
near the bottom of the ladder, best near the top, French and V. In the harness: tap counts as above;
undo restores the list and the saved session; undoing the first climb deletes the session, as ✕ does
now; at 15 climbs *Done* is within one short scroll.

---

## 4. Step 2 — A recap when you finish

*Done* shows *Session saved* for 2.5 seconds, then an empty form. This is the moment the climber
cares most, and the app already knows what the session changed.

```
┌───────────────────────────────────────────────┐
│ DONE · FLASHPOINT                             │
│ 15 climbs · 9 sent · Best V5                  │
│                                               │
│ ▲ First V5 send logged since 3 November       │
│ ▲ V5 base: 5 of 8  →  6 of 8                  │
│                                               │
│ [ See session ]                  [ Close ]    │
└───────────────────────────────────────────────┘
```

- **At most three lines, and only true ones.** In order: a goal reached, the hardest send in the log or
  the first send or flash at a grade in 28 days, the base moving or the count towards the next one, the
  most climbs in a session for a while. If none apply, the top line stands alone. No filler praise.
- **It describes the log, not the climber** (`betalog_data_honesty_spec.md`): *logged*, never *you
  can*. Grades below the base are never news, and "most climbs since" needs 28 days and at least three
  sessions in between. On Ben's log to 18 December, 11 of 35 climbing sessions get no line.
- **No AI and no key.** `sessionRecap(session, sessions, goals)` in `lib/recap.js` reads the log with and
  without the session, as of its own day, through `currentReading` and `goalEvidence`.
- **Where.** A sheet on *Done*, and on *Finish* from Log and the Dashboard.
- Not in it: the week's scheduled days (the Shameometer says that), and hang, gym and cardio sessions,
  which can get the same sheet with their own facts later.

### 4.1 Ask the coach about it

Ben, 2026-12-23: *"How about a session AI overview / Summary afterwards?"* The facts say what changed; the
coach says what it means next to the note, the feel, the days around it and the goals, and one thing for
next time.

- **A tap, never automatic.** *Done* stays instant and works without signal.
- **The app does the sums.** The model is given the recap as already on screen and told not to list it
  back. The answer is a comment and an optional *next*, held to a schema on Claude and parsed on Groq.
- **It is told what lies around the session, and the rules.** The first real answer (Ben, 2026-12-23, on
  Claude Haiku) listed the recap back, described two earlier sessions when it had been given one, missed
  the illness, and said to start the next session on a V4: *"What does this man ie try v4 first?"* So
  `sessionBackground` works out the last three climbing sessions, the break, the base, the grade above it
  and the goal; and *next* must warm up first, never send a climber to try their own base, and ease back
  after illness.
- **On the latest climb session, for a week** — on the recap and in History's detail sheet. Advice about
  the next session is no use on an old one. An answer already given stays readable.
- **Kept on the device**, not on the session: the coach is told about illness detail, which never leaves
  the phone, and an answer can repeat it.

### 4.2 AI only with a key that works

Ben, 2026-12-23: *"ensure any AI stuff only visible if a valid key provided"*. The app used to count any key
with the right first letters. Now the provider is asked: on *Save* in Settings, and once at start-up for a
key saved before this. `coachConfig().key` is empty until the answer is yes, and the Coach tab, the tip, its
widget chip, *Ask*, saved answers and the off periods' mention of a coach all hang on it. A 401 at any time
switches it all off and Settings says why. A rate limit, an outage or no signal never does.

---

## 5. Step 3 — The Dashboard opens on climbing

On a phone, the first screen is three count boxes, *Due today*, the Shameometer and Cardio. The first
climbing card starts about 730 px down, right at the bottom edge. A climbing app should open on
climbing.

- **Default order:** Boulder, Rope, Activity, Shameometer, then the rest. It only changes accounts
  that have never dragged a widget; a saved order is left alone.
- **One *Today* card** in place of up to three strips (*Continue*, the counts, *Due today*): what is
  open, what is due and ticked, and one line, *2 sessions this week · 31-week streak* (with the best
  when it is longer). The all-time total moves to the top of History.
- **The Shameometer stays**, still open by default. It is part of the app's character. It is just not
  the headline.

---

## 6. Step 4 — Start from last time

Every other logger opens on fixed defaults, so the climber re-enters what the app already has.

| Logger | Opens on now | Should open on |
|---|---|---|
| Train | *90/90 Hip Stretch*, then A to Z | **Recent**: the last six exercises and routines used, then the list |
| Gym sets | The routine's target | **The sets you did last time**, with *Last: 3 × 8 at +5 kg, 14 Dec* above them |
| Free Hang | 4 Finger, Half Crimp, 20mm, 10 s, bodyweight | The last free hang |
| Cardio | 30 min, miles | The last one of that activity, and its unit |

The gym row matters most. Progress comes from beating last time, and today that means finding it in
History first. One pure `lastTime(sessions, kind, id)` serves all four. A changed target in the
routine still wins if it was edited after the last session.

Several exercises in one unplanned gym session is already on BTL-B144 and fits here: *+ Add exercise*
at the foot of the gym sheet.

---

## 7. Step 5 — A History you can find things in

Seven months is one list about 17,000 px long, or 20 screens, with nothing to jump to.

- **Month headings** that stay at the top as you scroll: *December 2026 · 11 sessions · best V5*.
- **Filter chips:** All, Climb, Hang, Train, Cardio, Health. *All* leaves out weigh-ins and drinks
  unless turned on, which does most of what BTL-B168 asks for.
- **Search** over venue, notes, grade and routine name. *V5* finds every session with a V5.
- **Only the latest three months are drawn at first**, with *Show earlier* below.

---

## 8. Step 6 — A first session that starts itself

After giving a name, a new account sees three zeros and *Start logging sessions to see your stats
here*, which is not a button. Log then has no grades until a discipline is picked, and Flash, Send,
Repeat and Attempt are not explained.

- The Dashboard shows one card until there is a session: **Log your first climb**, a button to Log.
- The logger starts on Boulder rather than on nothing.
- For the first three climbs only, one line under the outcomes: *Flash: first go. Send: got it.
  Repeat: done it before. Attempt: not yet.*
- After session one, the recap (§4) offers *Set a goal*.

The other empty screens are BTL-B170 and follow the same rule: say what goes here, give one button.

---

## 9. Extras — new features, after the above

In order of value for effort.

1. **Rest timer between gym sets.** Every exercise and routine already stores a rest time, and you can
   edit it, but the logger never uses it. Tap a set done, the countdown starts, the hangboard beep ends
   it. Small.
2. **Say your session.** One box: *"3 V3 flashes, V4 second go, fell off a V5 three times"* becomes
   rows to check before saving. The phone's own dictation does the listening, and plain code does the
   reading, so no key and no cost. It suits logging in the car afterwards. Medium.
3. **Projects.** Name a problem (*pink slab, V5*) and log goes at it over several days: *4 sessions,
   11 goes, sent 14 December*. This is the light version of route identity (BTL-B11), only for climbs
   you choose to name, with the pyramid unchanged. Medium.
4. **A coach that can act.** Its suggested actions are text today. Give each a button where one fits:
   *Add to schedule*, *Set this goal*. Nothing happens until it is tapped. Medium.
5. **A Sunday note.** One push a week built from the recap: *3 sessions, first V5 since November, one
   scheduled day missed*. Off unless turned on. The push Worker only sends weekly reminders today, so it needs the
   one-off messages BTL-B90 also asks for. Medium.

**One thing to do before growth: the storage limit (BTL-B105).** Each account is one Firestore document
with a 1 MiB cap. By Firestore's sizing rules a 12-climb session is about 2.3 KB, so roughly **450
sessions** fill it. At three a week that is under three years, and then sync stops for that person.
About a third of each stored climb is the venue name repeated and three empty fields; not storing
those buys time. The lasting fix is one document per session. Real log sizes should be measured first.

---

## 10. Leave alone

- **No more dashboard widgets.** Eight is plenty; new facts go in the recap or an existing card.
- **No *pending* session state.** Settled in `betalog_logging_as_you_go_spec.md` §2.
- **No new competition features** until a real comp has run (BTL-B144).
- **No feed, likes or comments.** Friends as a comparison is enough.
- **The exercise library stays whole** (Ben, 2026-10-11). *Recent* solves the problem of finding things.
- **Themes and dark mode** (BTL-B167) are worth having but large, and make nothing quicker.

---

## 11. Order

0, 1, 2, 3 first: they are most of the gain. Then use it at the wall for a couple of weeks before
choosing between 4, 5 and 6. If other people are about to be invited, do 6 straight after 1. Each step
is its own branch and its own release, with `help.html` changed in the same commit.

**How to tell it worked:** taps for the test session (20 now, 15 after), and whether sessions are
logged at the wall or afterwards. The log already has the times to answer that.

---

## 12. Questions for Ben

| | Question | Recommendation |
|---|---|---|
| Q1 *(yes, 2026-12-23)* | Should the grade stay picked after each climb? It saves the most taps, but a forgotten change logs the wrong grade | Yes, with *Undo* and tap-to-change |
| Q2 *(yes, 2026-12-23)* | Hide grades outside your range behind *All*? | Yes. Two above your best leaves room to surprise yourself |
| Q3 *(yes, 2026-12-23)* | Climbing cards above the Shameometer by default? | Yes |
| Q4 | One streak or two? | One, any session, everywhere. If Friends should stay climbing-only, label it *climbing streak* |
| Q5 | Who is this for next: you, or new climbers? | It decides whether step 6 comes second or last |
