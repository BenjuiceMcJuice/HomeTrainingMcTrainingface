# BetaLog — Default Routines

The routines built into the app: three for the hangboard, two for training. The source is
`betalog-react/src/lib/defaultRoutines.js`; update this file when it changes.

Last updated: 2026-12-24

---

## Notes

- Seeded on load by id. A routine already there is never overwritten, so edits are kept.
- Built-in routines can be edited but not deleted. *Settings › Restore defaults* puts them back as they
  came.
- The twelve climbing routines this file used to describe (4x4s, Pyramid, ARCing and Endurance Laps,
  each for boulder, lead and top rope) were retired. Their ids stay in `defaultRoutines.js` only so
  loading can remove them from old logs.

---

## Hangboard routines

All are on a 30mm edge at bodyweight; the climber sets the weight.

### Max Hangs

Maximum finger strength: short, near-maximal hangs with full recovery. Load matters, not volume.

| Grip | Hang | Reps | Set rest | Sets |
|---|---|---|---|---|
| 4 Finger · Half Crimp | 7s | 1 | 3 min | 6 |
| 4 Finger · Open Hand | 7s | 1 | 3 min | 6 |

### 7:3 Repeaters

Finger strength endurance at sub-maximal load.

| Grip | Hang | Rep rest | Reps | Set rest | Sets |
|---|---|---|---|---|---|
| 4 Finger · Half Crimp | 7s | 3s | 6 | 2.5 min | 4 |
| 4 Finger · Open Hand | 7s | 3s | 6 | 2.5 min | 4 |

### Sub-Max Repeaters

Tendon conditioning: low load, done often, never to failure. One set of each grip, 10s hang and 20s rest.

| Order | Grip | Reps |
|---|---|---|
| 1 | 4 Finger · Half Crimp | 6 |
| 2 | Front 3 · Open Hand | 6 |
| 3 | Front 2 · Open Hand | 2 |
| 4 | Middle 2 · Open Hand | 2 |
| 5 | Front 2 · Half Crimp | 2 |
| 6 | Middle 2 · Half Crimp | 2 |

---

## Training routines

### Pull Strength

Pulling power for climbing, twice a week. Heavy pulling first while fresh, shoulder work last.

| Exercise | Sets × reps | Rest |
|---|---|---|
| Scapula Pulls | 3 × 8 | 60s |
| Pull-ups | 5 × 4 | 150s |
| Lock-off Hold | 3 × 5s | 90s |
| Bent Over Row | 3 × 8 | 60s |
| Prone Y-Raise | 3 × 10 | 45s |
| External Rotation | 3 × 12 | 45s |

### Climber's Prehab

Light shoulder, push and wrist work to balance the pulling, once or twice a week.

| Exercise | Sets × reps | Rest |
|---|---|---|
| Shoulder Dislocates | 2 × 10 | 30s |
| W-Pulls | 3 × 12 | 45s |
| Face Pulls | 3 × 15 | 45s |
| Push-ups | 3 × 12 | 60s |
| Wrist Curls | 2 × 15 | 30s |
| Reverse Wrist Curls | 2 × 15 | 30s |
| Wrist Pronation/Supination | 2 × 15 | 30s |

---

## Hangboard Timer — the May 2026 brief

> The brief the timer was built from, kept for its reasoning. All of it is built, the exit bug
> included. How the timer behaves now is `src/lib/hangTimer.js` and `HangboardTimer.jsx`, and chapter 4
> of the guide (`/help.html`).

Reference screenshot: `IMG_9533.png` (Free Hang app, purple timer screen)

---

### Inter-grip rest phase (added 2026-05-16)

Between each grip block (after completing all reps and sets for one grip), the timer enters a dedicated **inter-grip rest** phase before starting the next grip. This is distinct from the within-set rep rest (`restSecs`) and the between-set rest (`setRest`).

**Behaviour:**
- Shows a full-screen countdown labelled **"NEXT GRIP"** or **"REST"** with the upcoming grip name displayed
- Duration is configurable per routine (default: `gripRestSecs` on the HangGrip or routine-level default)
- Audio cue at 3s, 2s, 1s before the next grip starts
- User can skip it by tapping Skip

**Phase sequence for a multi-grip routine:**
```
GET READY → [Grip 1: hang → rep rest → hang → ...] → INTER-GRIP REST → [Grip 2: hang → rep rest → ...] → DONE
```

**Timer state machine phases (full list):**
`preview` → `ready` → `hanging` → `rep-rest` → `set-rest` → `grip-rest` → `done`

---

### Get Ready phase

- Before the first rep of every session, show a 15-second countdown phase labelled **"GET READY"**
- Same full-screen timer layout as the hang/rest phases
- Audio cue at 3s, 2s, 1s, then a distinct start beep when the hang begins
- This is on by default; user can skip it by tapping Skip

---

### Timer screen layout

Current layout issues to fix (based on screenshot):

**"HANG" / "REST" label** — currently small caps above the number. Make it much larger — should read clearly at a glance from arm's length while hanging. Suggested: same weight as the countdown number, roughly half its size.

**Countdown number** — keep large, centred, dominant. No change needed.

**Grip name** ("4 Finger · Half Crimp") — keep as is, bold, below the number.

**Progress indicator** ("Grip 1/1 · Set 1/1 · Rep 3/6") — make larger and highlight the active segment:
- Each segment (Grip X/X, Set X/X, Rep X/X) displayed as a pill or chip
- The segment that is currently incrementing should be visually highlighted (white background, coloured text, or increased opacity) vs the others which are muted
- During a hang: Rep is active → highlight Rep chip
- Between reps (rest): Rep is still active
- Between sets: Set is active → highlight Set chip
- Between grips: Grip is active → highlight Grip chip

---

### Controls

Pause / Skip / End — keep layout as is.

**"Discard session"** — rename to **"Cancel session"** for clarity.

---

### Bug — timer continues after exit

**Issue:** Closing or cancelling the timer screen does not stop the audio or the underlying interval/timeout. Beeps and countdown continue in the background.

**Fix required:**
- On exit (X button, Cancel session, or any navigation away from the timer), all `setInterval`, `setTimeout`, and Web Audio / `AudioContext` instances must be cleared/closed immediately
- Recommended pattern: store all timer IDs in a ref or module-level variable on start; call a single `cleanupTimer()` function on every exit path
- This must cover: X button, Cancel session tap, browser back gesture, and navigating to another tab/page while the timer is active
- If using Web Audio, call `audioContext.close()` on cleanup
- Add a check: if the timer component unmounts and cleanup has not been called, call it automatically (React `useEffect` cleanup function is the right place for this)

