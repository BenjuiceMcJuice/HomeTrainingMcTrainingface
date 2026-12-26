# Mood log — one tap a day, kept on the phone

*What it specifies: a daily mood score on Log › Health, an optional question when the app is first
opened each day, and where moods are seen and corrected. Build status is in `BACKLOG.md`.*

---

## 1. Why

Ben, 2026-12-23: *"I wonder if we also add a general 'Mood' that can be logged in health … For example
I tend to feel better when doing more regular exercise."* Nothing in the log could test that, and mood
cannot be filled in from memory months later, so it is recorded before anything reads it.

## 2. The scale

| Score | Word |
|---|---|
| 1 | Rough |
| 2 | Meh |
| 3 | OK |
| 4 | Good |
| 5 | Great |

The question is **How are you feeling today?** One question, not two: *motivated* is a different thing
from *feeling good*, and one scale for both would answer neither. The number is stored and the word is
a label, so words can change without touching the log. One colour, not the session feel's green to red:
there 5 is the hardest, here it is the best.

## 3. Data

```
il_moodLog      MoodEntry[]   { date, score: 1–5, loggedAt }   one per day
il_moodPrompt   { on: boolean, skipped: date | null, remindTime: "HH:MM" | null }
```

- **A day with no entry is blank.** Never OK, never bad.
- **`loggedAt`** is the tap that set the score, so a mood corrected days later can be told from one
  logged that day.
- **The day starts at 04:00**, a deliberate exception to `lib/dates.js`: 00:30 is the end of a day.
- **Device-local**, like the illness detail and for the same reason: not in `SYNC_KEYS`, never in
  Firestore, not on the friends profile, not sent to the AI coach.
- **Written with `setLocalData`, not `setData`.** `setData` marks the device as holding changes the
  cloud never got. The daily question is tapped while the cloud copy is still being pulled, and a marked
  device pushes its own older log over that copy.
- **Backup:** Export JSON holds the moods. Import JSON fills the days the phone has none for and
  changes no day it has. Like the rest of the log on a device, moods stay on it after signing out.

Pure functions in `lib/mood.js`; `hooks/useMood.js` writes.

## 4. What the athlete sees

**The card**, first on Log › Health: the five buttons for today, saved on the tap, and the switch *Ask me
when I first open the app each day*, off until switched on. It had a strip of the last seven days to
fill in; Ben, 2026-12-24: *"Mood should match weight … it's an in the moment thing"*. So, as with weight,
Log takes today's, the Dashboard shows them, and History corrects them.

**The Dashboard widget** (`MoodWidget`): today's mood or *Not logged today*, then a line over 30d, 90d or
12m (weekly averages at 90d, monthly at 12m), the days logged and their average. The axis is always 1 to
5, so steady weeks look steady. A missed day is a gap, never joined across. Shown once a mood is logged.

**History** has a row for each mood, under its day. Tapping it opens a sheet to change the score or the
date, or delete it. A day holds one mood, so it will not move onto a day that has one.

**The daily question** covers the whole screen: a sheet would leave the Shameometer showing, and the
answer should come before the score. Five buttons and *Skip*. A skip records no mood, and the question
does not come back that day. It is decided as the app opens and when an installed app returns to the
foreground, never in between, and stays away:

- on any `/comp` page, or while a competition the athlete entered is running;
- while a climb or gym session of today's is open. One left open on another day does not count.

**The notification** is a second switch, *Send me a notification*, with a time that starts at 08:00.
Either switch works without the other. It needs notifications on this device: switching it on turns
them on, which asks the phone's permission once, and if that is declined it stays off and says why.
Turning notifications off in Plan › Schedule stops it too.

- It reaches the push Worker as an ordinary schedule entry (`moodReminderEntries`, id `mood`), due every
  day, so the Worker needs no change. `public/sw.js` replaces the Worker's *Scheduled for …* line with
  *Tap to log your mood*.
- The Worker learns that a reminder is wanted and when, and nothing about any answer. So it also comes
  on a day already logged.
- Tapping it opens `/log?routine=mood`, which lands on Log › Health; the daily question covers that
  when it is switched on and due. Answered or skipped, it then goes on to the Dashboard: nothing is left
  to do on Health. It stays on Log if a sheet is open underneath, which may be half filled in.
- With the daily question off, a tap on the card stays on Health, so the score can be seen and changed.
- The question opened any other way leaves the app on the page it was on.

## 5. Reading it later

The widget shows moods and draws no conclusion from them. When something does (BTL-B188):

- Compare a day's mood with the days **before** it. On the same day, a good mood may be why somebody
  trained.
- Say how many days stand behind an answer, and *not enough yet* when there are too few.
- The data honesty spec applies: it describes the log, not the person.
