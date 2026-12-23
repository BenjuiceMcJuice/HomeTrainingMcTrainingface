import { localIso, localToday } from './dates'
/**
 * BetaLog — Shared stats utilities
 *
 * Pure data functions used by both UI components (Dashboard, LevelCard)
 * and storage.js (public profile builder). No React imports — safe to use
 * from any module without circular dependencies.
 */

// ---------------------------------------------------------------------------
// Grade constants
// ---------------------------------------------------------------------------

var V_GRADES      = ['V0','V1','V2','V3','V4','V5','V6','V7','V8','V9','V10','V11','V12','V13','V14','V15','V16','V17']
var FRENCH_GRADES = ['4','5','5+','6a','6a+','6b','6b+','6c','6c+','7a','7a+','7b','7b+','7c','7c+','8a','8a+','8b','8b+','8c','8c+','9a','9a+','9b','9b+','9c']

// ---------------------------------------------------------------------------
// Grade → Level mapping
// ---------------------------------------------------------------------------

var V_LEVEL = {
  V0: 'Beginner', V1: 'Beginner',
  V2: 'Intermediate', V3: 'Intermediate',
  V4: 'Advanced', V5: 'Advanced',
  V6: 'Expert', V7: 'Expert',
  V8: 'Elite', V9: 'Elite',
  V10: 'Pro', V11: 'Pro',
  V12: 'World Class', V13: 'World Class', V14: 'World Class', V15: 'World Class', V16: 'World Class', V17: 'World Class',
}

var FRENCH_LEVEL = {
  '4': 'Beginner', '5': 'Beginner', '5+': 'Beginner',
  '6a': 'Intermediate', '6a+': 'Intermediate', '6b': 'Intermediate', '6b+': 'Intermediate',
  '6c': 'Advanced', '6c+': 'Advanced', '7a': 'Advanced', '7a+': 'Advanced',
  '7b': 'Expert', '7b+': 'Expert', '7c': 'Expert', '7c+': 'Expert',
  '8a': 'Elite', '8a+': 'Elite',
  '8b': 'World Class', '8b+': 'World Class', '8c': 'World Class', '8c+': 'World Class',
  '9a': 'World Class', '9a+': 'World Class', '9b': 'World Class', '9b+': 'World Class', '9c': 'World Class',
}

var LEVEL_COLOR = {
  'Beginner':     { color: '#8892a4', bg: '#f1f2f6' },
  'Intermediate': { color: '#0d9488', bg: '#ecfdf5' },
  'Advanced':     { color: '#3b82f6', bg: '#eff6ff' },
  'Expert':       { color: '#8b5cf6', bg: '#f5f3ff' },
  'Elite':        { color: '#ea580c', bg: '#fff7ed' },
  'Pro':          { color: '#dc2626', bg: '#fef2f2' },
  'World Class':  { color: '#d97706', bg: '#fffbeb' },
}

function gradeLevel(grade, system) {
  return (system === 'v' ? V_LEVEL : FRENCH_LEVEL)[grade] || null
}

/**
 * Get the colour for a grade based on its level tier.
 * @param {string} grade - e.g. 'V6' or '7a'
 * @param {string} system - 'v' or 'french'
 * @returns {string} hex colour string, or default grey
 */
function gradeColor(grade, system) {
  var level = gradeLevel(grade, system)
  if (!level || !LEVEL_COLOR[level]) return '#7a8299'
  return LEVEL_COLOR[level].color
}

/**
 * Filter sessions to the last N days.
 * @param {object[]} sessions
 * @param {number} days
 * @returns {object[]}
 */
function filterSessionsByDays(sessions, days) {
  var cutoff = new Date()
  cutoff.setDate(cutoff.getDate() - days)
  var cutoffStr = localIso(cutoff)
  return sessions.filter(function (s) { return s.date >= cutoffStr })
}

// ---------------------------------------------------------------------------
// Climbing stats calculation
// ---------------------------------------------------------------------------

/**
 * Sessions needed in a window before a consistent grade read from it means
 * anything.
 *
 * `calcConsistentGrade` asks for ≥3 attempts *at a grade*, which one session of
 * warm-ups satisfies on its own — three V1s in an evening make "consistent at
 * V1" true and useless. Consistency is about repeating a grade across sessions,
 * so a window holding one or two of them has not shown anything to be
 * consistent. Three is the same number the attempt rule already uses.
 */
var MIN_WINDOW_SESSIONS = 3

/**
 * How many sessions in this list contain a climb in the given disciplines.
 *
 * Used to decide whether a window is worth reading at all, so it counts
 * *sessions that touched the discipline*, not climbs: ten problems on one
 * evening is one data point about how you climb, not ten.
 *
 * @param {object[]} sessions
 * @param {string[]} disciplines
 * @returns {number}
 */
function countDisciplineSessions(sessions, disciplines) {
  var n = 0
  ;(sessions || []).forEach(function (s) {
    if (!s || s.type !== 'climb') return
    var touched = false
    ;(s.climbs || []).forEach(function (c) {
      if (disciplines.indexOf(c.discipline) !== -1) touched = true
    })
    if (touched) n++
  })
  return n
}

function calcConsistentGrade(gradeMap, gradeOrder, system) {
  var best = null
  gradeOrder.forEach(function (g) {
    var d = gradeMap[g]
    if (!d || d.attempts < 3) return
    if (d.sends / d.attempts >= 0.4) {
      best = { grade: g, level: gradeLevel(g, system), system: system, idx: gradeOrder.indexOf(g) }
    }
  })
  return best
}

/**
 * Build stats for a single discipline group.
 * @param {object[]} sessions
 * @param {string[]} disciplines - e.g. ['boulder'] or ['lead','toprope']
 * @param {string[]} gradeOrder
 * @param {string} system - 'v' or 'french'
 */
function calcDisciplineStats(sessions, disciplines, gradeOrder, system) {
  var gradeMap = {}
  var total = 0, sends = 0, flashes = 0, repeats = 0
  var highestSend = null, highestFlash = null

  sessions.forEach(function (s) {
    if (s.type !== 'climb') return
    ;(s.climbs || []).forEach(function (c) {
      if (disciplines.indexOf(c.discipline) === -1) return
      total++
      var g = c.grade
      if (!gradeMap[g]) gradeMap[g] = { attempts: 0, sends: 0, flashes: 0, repeats: 0 }
      gradeMap[g].attempts++

      if (c.outcome === 'flashed') {
        gradeMap[g].sends++; gradeMap[g].flashes++; sends++; flashes++
      } else if (c.outcome === 'sent') {
        gradeMap[g].sends++; sends++
      } else if (c.outcome === 'repeat') {
        // Climbed clean, but a problem already sent: a climb at the grade,
        // never a new send, so it moves neither `sends` nor the highest send.
        gradeMap[g].repeats++; repeats++
      }

      if (isSend(c.outcome)) {
        var idx = gradeOrder.indexOf(g)
        if (highestSend === null || idx > highestSend.idx) highestSend = { grade: g, idx: idx }
        if (c.outcome === 'flashed') {
          if (highestFlash === null || idx > highestFlash.idx) highestFlash = { grade: g, idx: idx }
        }
      }
    })
  })

  var consistent = calcConsistentGrade(gradeMap, gradeOrder, system)

  return {
    gradeMap: gradeMap,
    total: total,
    sends: sends,
    flashes: flashes,
    repeats: repeats,
    sendRate: total > 0 ? Math.round(sends / total * 100) : 0,
    flashRate: total > 0 ? Math.round(flashes / total * 100) : 0,
    highestSend: highestSend,
    highestFlash: highestFlash,
    consistent: consistent,
    hasData: Object.keys(gradeMap).length > 0,
  }
}

// ---------------------------------------------------------------------------
// Date helpers
// ---------------------------------------------------------------------------

function todayStr() {
  return localToday()
}

/**
 * Returns the Monday (ISO date) of the week containing the given date string.
 */
function mondayOf(dateStr) {
  var d = new Date(dateStr + 'T12:00:00')
  var day = d.getDay()
  var diff = day === 0 ? 6 : day - 1
  d.setDate(d.getDate() - diff)
  return localIso(d)
}

/**
 * Shift an ISO date string by n days (n may be negative).
 */
function shiftDate(dateStr, days) {
  var d = new Date(dateStr + 'T12:00:00')
  d.setDate(d.getDate() + days)
  return localIso(d)
}

/**
 * Shift an ISO date string by n calendar months, snapping to the 1st.
 */
function shiftMonth(dateStr, months) {
  var d = new Date(dateStr.slice(0, 7) + '-01T12:00:00')
  d.setMonth(d.getMonth() + months)
  return localIso(d)
}

/**
 * Whole days between two ISO date strings (b - a).
 */
function daysBetween(a, b) {
  var ms = new Date(b + 'T12:00:00') - new Date(a + 'T12:00:00')
  return Math.round(ms / 86400000)
}

// ---------------------------------------------------------------------------
// Streak calculation
// ---------------------------------------------------------------------------

function calcBestWeekStreak(weekSet) {
  var mondays = Object.keys(weekSet).sort()
  if (!mondays.length) return 0

  var best = 1
  var run  = 1
  for (var i = 1; i < mondays.length; i++) {
    var prev = new Date(mondays[i - 1] + 'T12:00:00')
    prev.setDate(prev.getDate() + 7)
    if (localIso(prev) === mondays[i]) {
      run++
      if (run > best) best = run
    } else {
      run = 1
    }
  }
  return best
}

/**
 * Weekly streak: consecutive weeks (Mon-Sun) with at least one session.
 * Returns { current, best }.
 */
function calcWeeklyStreak(sessions) {
  if (!sessions.length) return { current: 0, best: 0 }

  var weekSet = {}
  sessions.forEach(function (s) {
    weekSet[mondayOf(s.date)] = true
  })

  var thisMon = mondayOf(todayStr())
  var current = 0
  var check   = thisMon

  if (!weekSet[check]) {
    var d = new Date(check + 'T12:00:00')
    d.setDate(d.getDate() - 7)
    check = localIso(d)
    if (!weekSet[check]) return { current: 0, best: calcBestWeekStreak(weekSet) }
  }

  while (weekSet[check]) {
    current++
    var prev = new Date(check + 'T12:00:00')
    prev.setDate(prev.getDate() - 7)
    check = localIso(prev)
  }

  return { current: current, best: Math.max(current, calcBestWeekStreak(weekSet)) }
}

/**
 * The week in a line, for the top of the Dashboard: *2 sessions this week ·
 * 31-week streak*. Any kind of session counts. Null on an empty log.
 */
function weekLine(sessions) {
  if (!sessions.length) return null
  var monday = mondayOf(todayStr())
  var n      = sessions.filter(function (s) { return s.date >= monday }).length
  var streak = calcWeeklyStreak(sessions)
  var line   = n ? n + ' session' + (n !== 1 ? 's' : '') + ' this week' : 'No sessions this week yet'
  if (!streak.current) return line + ' · Best streak ' + streak.best + ' week' + (streak.best !== 1 ? 's' : '')
  return line + ' · ' + streak.current + '-week streak' + (streak.best > streak.current ? ' (best ' + streak.best + ')' : '')
}

// ---------------------------------------------------------------------------
// Public profile builder
// ---------------------------------------------------------------------------

/**
 * Build the public profile data object for Firestore.
 * @param {object[]} sessions - all user sessions
 * @param {object|null} profile - athleteProfile
 * @returns {object} PublicProfile shape
 */
function buildPublicProfile(sessions, profile) {
  var boulderPeak    = calcDisciplineStats(sessions, ['boulder'], V_GRADES, 'v')
  var ropePeak       = calcDisciplineStats(sessions, ['lead', 'toprope'], FRENCH_GRADES, 'french')
  var climbSessions  = sessions.filter(function (s) { return s.type === 'climb' })
  var streak         = calcWeeklyStreak(climbSessions)

  // Last 5 sessions, summary only
  var sorted = sessions.slice().sort(function (a, b) {
    return a.date > b.date ? -1 : a.date < b.date ? 1 : 0
  })
  var recent = sorted.slice(0, 5).map(function (s) {
    var headline = ''
    if (s.type === 'climb') {
      var count = (s.climbs || []).length
      var sendCount = (s.climbs || []).filter(function (c) { return isClean(c.outcome) }).length
      headline = count + ' climb' + (count !== 1 ? 's' : '') + ', ' + sendCount + ' sent'
    } else if (s.type === 'gym') {
      var exCount = (s.exercises || []).length
      headline = exCount + ' exercise' + (exCount !== 1 ? 's' : '')
    } else if (s.type === 'hangboard') {
      var gripCount = (s.hangGrips || []).length
      headline = gripCount + ' grip' + (gripCount !== 1 ? 's' : '')
    }
    return {
      date: s.date,
      type: s.type,
      discipline: s.discipline || null,
      headline: headline,
    }
  })

  function levelSummary(stats) {
    if (!stats.hasData) return null
    return {
      consistent: stats.consistent ? stats.consistent.grade : null,
      project:    stats.highestSend ? stats.highestSend.grade : null,
      flash:      stats.highestFlash ? stats.highestFlash.grade : null,
      level:      stats.consistent ? stats.consistent.level : null,
    }
  }

  return {
    displayName: (profile && profile.name) || 'Climber',
    boulderLevel: levelSummary(boulderPeak),
    ropeLevel:    levelSummary(ropePeak),
    streak:       streak.current,
    recentSessions: recent,
    updatedAt:    new Date().toISOString(),
  }
}

// ---------------------------------------------------------------------------
// Calorie estimation (MET-based)
// ---------------------------------------------------------------------------

var SPORT_MET_VALUES = {
  'Badminton':                5.5,
  'Basketball (casual)':      6.5,
  'Basketball (competitive)': 8.0,
  'Boxing (bag work)':        6.0,
  'Boxing (sparring)':        9.0,
  'Cricket':                  4.8,
  'Dancing':                  4.8,
  'Football (casual)':        7.0,
  'Football (competitive)':   10.0,
  'Golf (walking)':           4.3,
  'Gymnastics':               3.8,
  'Hiking':                   5.3,
  'Hockey':                   8.0,
  'Kayaking':                 5.0,
  'Martial Arts':             10.0,
  'Netball':                  6.5,
  'Padel':                    6.0,
  'Paddleboarding':           6.0,
  'Rowing':                   7.0,
  'Rugby':                    8.3,
  'Skateboarding':            5.0,
  'Skiing':                   7.0,
  'Snowboarding':             5.3,
  'Squash':                   12.0,
  'Surfing':                  3.0,
  'Table Tennis':             4.0,
  'Tennis (casual)':          7.3,
  'Tennis (competitive)':     8.0,
  'Volleyball':               4.0,
  'Wrestling':                6.0,
  'Yoga (gentle)':            2.5,
  'Yoga (Vinyasa)':           4.0,
}

// Effort band multipliers [low, high] applied to base sport MET
var SPORT_EFFORT_MODS = {
  1: [0.8,  1.0 ],
  2: [0.9,  1.15],
  3: [1.1,  1.35],
  4: [1.3,  1.55],
  5: [1.5,  1.75],
}

var MET_SWIM = {
  breaststroke: { 1: 5.3, 2: 6.0, 3: 7.0 },
  front_crawl:  { 1: 5.8, 2: 7.0, 3: 9.8 },
  backstroke:   { 1: 4.8, 2: 6.0, 3: 8.0 },
  butterfly:    { 1: 8.0, 2: 10.5, 3: 13.8 },
  general:      { 1: 5.0, 2: 6.0, 3: 8.0 },
}

var MET_CARDIO = {
  swim:  { 1: 5.0, 2: 6.0, 3: 8.0 },
  run:   { 1: 7.0, 2: 9.0, 3: 12.0 },
  cycle: { 1: 5.5, 2: 8.0, 3: 12.0 },
  row:   { 1: 4.5, 2: 7.0, 3: 10.0 },
  walk:  { 1: 2.5, 2: 3.5, 3: 4.5 },
}

// Pace-to-MET tables. Each entry [minMetresPerMin, MET], fastest first.
var PACE_MET = {
  run:   [[233, 14.5], [200, 12.0], [166, 10.5], [133, 9.0], [0, 7.0]],
  cycle: [[433, 12.0], [367, 10.0], [317, 8.0],  [267, 6.8], [0, 5.5]],
  walk:  [[108, 5.0],  [92,  4.3],  [67,  3.5],  [0,   2.5]],
  row:   [[285, 12.0], [250, 10.0], [200, 7.0],   [0,   4.5]],
}

var PACE_MET_SWIM = {
  breaststroke: [[40, 7.0], [30, 6.0], [20, 5.3], [0, 4.0]],
  front_crawl:  [[55, 9.8], [40, 7.5], [25, 5.8], [0, 5.0]],
  backstroke:   [[50, 8.5], [35, 6.5], [22, 5.3], [0, 4.5]],
  butterfly:    [[40, 13.0],[28, 10.0],[18, 8.0],  [0, 6.5]],
  general:      [[45, 8.0], [35, 6.0], [22, 5.0], [0, 4.0]],
}

// Per-metre calorie cost for swimming, scaled to 70 kg.
// Based on Pendergast et al. (1977): Csw is approximately speed-independent
// at recreational paces (0.5–1.0 m/s), making distance the primary cost driver.
// Values calibrated against Garmin's ~25–30 kcal/100 m reports.
/**
 * Energy cost of covering ground, in kcal per kg of bodyweight per km.
 *
 * ## Why a second calorie model exists *(BTL-B3, 2026-09-12)*
 *
 * The pace-based model (`getPaceMET` + `estimateCalories`) needs a duration, and
 * the duration is the field people do not fill in — the log sheet opened at 30
 * minutes every time, so 24 of 36 walks in a real export were stamped 30 minutes
 * whatever the distance. A model that needs a number nobody supplies produces
 * confident wrong answers.
 *
 * Distance is the number people *do* supply. Swimming has always been costed
 * this way here (`KCAL_PER_METRE_SWIM`); this extends the same idea to the three
 * land activities, so "just log the distance" is a complete answer.
 *
 * ## Where these numbers come from — and why not from a textbook
 *
 * **Derived from this app's own `PACE_MET` tables, not looked up.** Running
 * 10 km at each pace the table knows about, converting the result to kcal per kg
 * per km, gives:
 *
 * ```
 * walk   3km/h 0.85  4km/h 0.88  5km/h 0.71  5.5 0.78  6.5 0.77  7.8 0.64
 * run    8km/h 1.13  10km/h 1.06  12km/h 1.00  14 1.04  16.8 0.87
 * cycle  12km/h 0.46  16km/h 0.42  19km/h 0.42  22 0.45  26 0.46  30 0.40
 * ```
 *
 * The midpoints below are those ranges, and the spreads are their actual width.
 * Deriving rather than looking up matters for a reason found the hard way: the
 * textbook "0.5 kcal/kg/km walking" is a **net** figure, above resting
 * metabolism, while every MET-based number in this app is **gross**. Using 0.53
 * made the distance model read 25% under the pace model for the same walk — two
 * models of one activity disagreeing, which is the defect the grade pyramid work
 * spent two days removing elsewhere.
 *
 * **Cycling turned out not to be the weak case.** The reasoning that it would be
 * — drag rises with the square of speed — is about *power*, not about energy per
 * km: riding faster raises the MET and cuts the time by nearly the same factor,
 * so the cost per km is the **flattest of the three** (0.40–0.46 across 12–30
 * km/h, against walking's 0.64–0.88). So cycling needs no effort banding, and
 * walking carries the widest range.
 *
 * These are still **stated conventions** and anything showing the figure should
 * say it came from the distance.
 */
var KCAL_PER_KG_KM = { walk: 0.76, run: 1.00, cycle: 0.43 }

/**
 * Half-width of each stated range, as a fraction — the spread the pace table
 * actually shows across that activity's plausible paces, not a uniform guess.
 */
var DISTANCE_KCAL_SPREAD = { walk: 0.16, run: 0.13, cycle: 0.07 }

/**
 * Calories from distance alone, for walking, running and cycling.
 *
 * Mirrors `getSwimKcalRange`: no duration, and null rather than a guess when the
 * inputs cannot answer the question.
 *
 * @param {string} activity - 'walk' | 'run' | 'cycle'
 * @param {number|null} metres
 * @param {number|null} weightKg
 * @returns {{low: number, high: number}|null}
 */
function getDistanceKcalRange(activity, metres, weightKg) {
  if (!metres || !weightKg || metres <= 0 || weightKg <= 0) return null

  var perKgKm = KCAL_PER_KG_KM[activity]
  if (perKgKm === undefined) return null

  var mid    = perKgKm * weightKg * (metres / 1000)
  var spread = DISTANCE_KCAL_SPREAD[activity] || 0.15
  return {
    low:  Math.round(mid * (1 - spread)),
    high: Math.round(mid * (1 + spread)),
  }
}

var KCAL_PER_METRE_SWIM = {
  breaststroke: 0.30,
  front_crawl:  0.20,
  backstroke:   0.22,
  butterfly:    0.44,
  general:      0.25,
}

/**
 * Estimate calorie range for a swim from distance + weight alone.
 * Returns a ±10 % band to reflect technique variation.
 * @param {string|null} strokeType
 * @param {number} metres
 * @param {number} weightKg
 * @returns {{ low: number, high: number } | null}
 */
function getSwimKcalRange(strokeType, metres, weightKg) {
  if (!metres || !weightKg || metres <= 0 || weightKg <= 0) return null
  var perMetre = KCAL_PER_METRE_SWIM[strokeType] || KCAL_PER_METRE_SWIM.general
  var mid = perMetre * metres * (weightKg / 70)
  return { low: Math.round(mid * 0.9), high: Math.round(mid * 1.1) }
}

function lookupPaceMet(table, mPerMin) {
  for (var i = 0; i < table.length; i++) {
    if (mPerMin >= table[i][0]) return table[i][1]
  }
  return table[table.length - 1][1]
}

/**
 * Get MET range from pace when distance and duration are both known.
 * Returns { low, high } (±10% band) or null.
 * @param {string} activity
 * @param {string|null} strokeType
 * @param {number} metres
 * @param {number} durationMins
 * @returns {{ low: number, high: number } | null}
 */
function getPaceMET(activity, strokeType, metres, durationMins) {
  if (!metres || !durationMins || metres <= 0 || durationMins <= 0) return null
  var mPerMin = metres / durationMins
  var met = null
  if (activity === 'swim') {
    var swimTable = (strokeType && PACE_MET_SWIM[strokeType]) ? PACE_MET_SWIM[strokeType] : PACE_MET_SWIM.general
    met = lookupPaceMet(swimTable, mPerMin)
  } else if (PACE_MET[activity]) {
    met = lookupPaceMet(PACE_MET[activity], mPerMin)
  }
  if (met === null) return null
  return { low: Math.round(met * 0.9 * 10) / 10, high: Math.round(met * 1.1 * 10) / 10 }
}

/**
 * Derive distance in metres from a saved session object.
 * Returns null if insufficient data.
 * @param {object} session
 * @returns {number|null}
 */
function deriveSessionMetres(session) {
  var q    = session.cardioQuantity
  var unit = session.cardioUnit
  if (!q || !unit) return null
  if (session.cardioActivity === 'swim') {
    if (unit === 'lengths' && session.cardioPoolLength) return Math.round(q * session.cardioPoolLength)
    if (unit === 'm') return q
    if (unit === 'km') return q * 1000
    return null
  }
  if (unit === 'm')     return q
  if (unit === 'km')    return q * 1000
  if (unit === 'miles') return Math.round(q * 1609.34)
  return null
}

/**
 * Get MET range {low, high} for a cardio activity.
 * effort 1=Easy, 2=Moderate, 3=Hard, 4-5=Very Hard/Max.
 * @param {string} activity
 * @param {string|null} strokeType - swim only
 * @param {number} effort - 1-5
 * @param {string|null} sportKey - sport name key from SPORT_MET_VALUES (sport activity only)
 * @returns {{ low: number, high: number } | null}
 */
function getMETRange(activity, strokeType, effort, sportKey) {
  if (!activity || !effort) return null

  if (activity === 'sport') {
    if (!sportKey || !SPORT_MET_VALUES[sportKey]) return null
    var base = SPORT_MET_VALUES[sportKey]
    var mods = SPORT_EFFORT_MODS[effort] || SPORT_EFFORT_MODS[3]
    return { low: base * mods[0], high: base * mods[1] }
  }

  var table = (activity === 'swim' && strokeType && MET_SWIM[strokeType])
    ? MET_SWIM[strokeType]
    : MET_CARDIO[activity]
  if (!table) return null

  // The table gives three anchors: [1] light, [2] moderate, [3] vigorous.
  // Effort 2 and 3 sit straight on them; 1 and 4-5 extrapolate outwards so all
  // five rungs of the slider produce a different answer, the same way
  // SPORT_EFFORT_MODS already does for sports.
  var t1 = table[1]
  var t2 = table[2] || t1 * 1.15
  var t3 = table[3] || t2 * 1.15

  var low, high
  if (effort === 1) {            // Easy
    low  = t1 * 0.8
    high = t1
  } else if (effort === 2) {     // Moderate
    low  = t1
    high = t2
  } else if (effort === 3) {     // Hard
    low  = t2
    high = t3
  } else if (effort === 4) {     // Very Hard
    low  = t3
    high = t3 * 1.15
  } else {                       // Max
    low  = t3 * 1.15
    high = t3 * 1.3
  }
  return { low: Math.round(low * 10) / 10, high: Math.round(high * 10) / 10 }
}

/**
 * Estimate calorie burn range from MET range, weight and duration.
 * @param {{ low: number, high: number }} metRange
 * @param {number} weightKg
 * @param {number} durationMins
 * @returns {{ low: number, high: number }}
 */
function estimateCalories(metRange, weightKg, durationMins) {
  var hours = durationMins / 60
  return {
    low:  Math.round(metRange.low  * weightKg * hours),
    high: Math.round(metRange.high * weightKg * hours),
  }
}

// ---------------------------------------------------------------------------
// Alcohol-free streak
// ---------------------------------------------------------------------------

/**
 * Consecutive alcohol-free days — whole days only.
 *
 * Today is still in progress, so it is never counted: the streak is the run
 * of finished days (yesterday backwards) with no drink logged. A drink logged
 * today still zeroes it — the run is over, not merely unfinished. Before
 * 2026-10-08 today counted as soon as it had no entry, so the number was one
 * higher than the days actually got through.
 * @param {import('./types').DrinkEntry[]} drinkLog
 * @returns {{ days: number, weeks: number, months: number }}
 */
function calcAlcoholFreeStreak(drinkLog) {
  var drinkDates = {}
  ;(drinkLog || []).forEach(function (e) { drinkDates[e.date] = true })

  // Nothing ever logged is not a streak — it used to walk back to the safety
  // cap and greet a new account with "121 months · 3651 days" (2026-10-11).
  if (Object.keys(drinkDates).length === 0) return { days: 0, weeks: 0, months: 0 }

  var streak = 0
  var d = new Date()
  if (!drinkDates[localIso(d)]) {
    d.setDate(d.getDate() - 1)
    while (true) {
      var dateStr = localIso(d)
      if (drinkDates[dateStr]) break
      streak++
      d.setDate(d.getDate() - 1)
      // Safety cap — don't loop forever on empty log
      if (streak > 3650) break
    }
  }

  return {
    days:   streak,
    weeks:  Math.floor(streak / 7),
    months: Math.floor(streak / 30),
  }
}

// ---------------------------------------------------------------------------
// Alcohol timeline
// ---------------------------------------------------------------------------

var MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Bucket count per timeline mode. */
var TIMELINE_MODES = {
  day:   { buckets: 30, label: '30d' },
  // 13 Monday-aligned weeks, not 12: the chip says 90d, so the bars have to
  // cover 90 days rather than the 84 that 12 weeks gives.
  week:  { buckets: 13, label: '90d' },
  month: { buckets: 12, label: '12m' },
}

/**
 * Window chip → bucket granularity.
 *
 * The card offers a *window*; the chart decides how to slice it (widget system
 * spec, rule 2). Before this the chips picked the granularity directly, so
 * "12w" and "90d" looked like the same kind of control on two cards and were
 * not.
 */
var WINDOW_BUCKET_MODE = {
  '30d': 'day',
  '90d': 'week',
  '12m': 'month',
}

/** UK low-risk guideline: 14 units per week. Null for daily buckets — the guideline isn't a daily one. */
function alcoholGuideline(mode) {
  if (mode === 'week')  return 14
  if (mode === 'month') return Math.round(14 * (365 / 12 / 7))
  return null
}

function bucketLabels(mode, start) {
  var d = new Date(start + 'T12:00:00')
  if (mode === 'month') {
    return {
      label:     MONTH_SHORT[d.getMonth()],
      fullLabel: MONTH_SHORT[d.getMonth()] + ' ' + d.getFullYear(),
    }
  }
  var short = d.getDate() + '/' + (d.getMonth() + 1)
  return {
    label:     short,
    fullLabel: mode === 'week' ? 'week of ' + short : short,
  }
}

/**
 * Aggregate the drink log into evenly spaced buckets ending with the current
 * day / week / month, for the dashboard alcohol timeline.
 *
 * @param {import('./types').DrinkEntry[]} drinkLog
 * @param {'day'|'week'|'month'} mode
 * @returns {{
 *   mode: string,
 *   buckets: { key: string, start: string, end: string, label: string, fullLabel: string, units: number, kcal: number, drinks: number }[],
 *   windowStart: string, windowEnd: string, totalDays: number,
 *   totalUnits: number, totalKcal: number, prevUnits: number,
 *   dryDays: number, drinkingDays: number, maxUnits: number,
 *   avgUnitsPerWeek: number, guideline: number|null,
 * }}
 */
/** Which bucket a date belongs to, in the given granularity. */
function bucketKeyFor(mode, date) {
  if (mode === 'month') return date.slice(0, 7)
  if (mode === 'week')  return mondayOf(date)
  return date
}

/**
 * The empty buckets for a window, oldest first, the last one containing today.
 *
 * Shared by every dashboard timeline — the alcohol chart, and the cardio and
 * gym charts added in phase D — so all three cover the same span and label
 * their axes the same way.
 *
 * @param {'day'|'week'|'month'} mode
 * @returns {{
 *   mode: string, today: string, windowStart: string, totalDays: number,
 *   indexByKey: Object<string, number>,
 *   buckets: { key: string, start: string, end: string, label: string, fullLabel: string }[],
 * }}
 */
function buildBucketScaffold(mode) {
  var m     = TIMELINE_MODES[mode] ? mode : 'week'
  var cfg   = TIMELINE_MODES[m]
  var today = todayStr()

  var starts = []
  var i
  if (m === 'day') {
    for (i = cfg.buckets - 1; i >= 0; i--) starts.push(shiftDate(today, -i))
  } else if (m === 'month') {
    for (i = cfg.buckets - 1; i >= 0; i--) starts.push(shiftMonth(today, -i))
  } else {
    var thisMon = mondayOf(today)
    for (i = cfg.buckets - 1; i >= 0; i--) starts.push(shiftDate(thisMon, -7 * i))
  }

  var indexByKey = {}
  var buckets = starts.map(function (s, idx) {
    var key    = m === 'month' ? s.slice(0, 7) : s
    var end    = m === 'day' ? s : m === 'week' ? shiftDate(s, 6) : shiftDate(shiftMonth(s, 1), -1)
    var labels = bucketLabels(m, s)
    indexByKey[key] = idx
    return { key: key, start: s, end: end, label: labels.label, fullLabel: labels.fullLabel }
  })

  return {
    mode:        m,
    today:       today,
    windowStart: starts[0],
    totalDays:   daysBetween(starts[0], today) + 1,
    indexByKey:  indexByKey,
    buckets:     buckets,
  }
}

/**
 * Sum any dated records into the shared buckets — the general form of the
 * alcohol timeline, for cards whose chart is one number per bucket.
 *
 * @param {{ date: string }[]} items
 * @param {'day'|'week'|'month'} mode
 * @param {(item: any) => number} valueOf - what one record contributes
 * @returns {{
 *   mode: string, windowStart: string, windowEnd: string, totalDays: number,
 *   total: number, maxValue: number,
 *   buckets: { key: string, start: string, end: string, label: string, fullLabel: string, value: number, count: number }[],
 * }}
 */
function buildValueTimeline(items, mode, valueOf) {
  var scaffold = buildBucketScaffold(mode)
  var buckets  = scaffold.buckets.map(function (b) {
    return Object.assign({}, b, { value: 0, count: 0 })
  })

  var total = 0
  ;(items || []).forEach(function (item) {
    if (!item || !item.date) return
    if (item.date < scaffold.windowStart || item.date > scaffold.today) return
    var idx = scaffold.indexByKey[bucketKeyFor(scaffold.mode, item.date)]
    if (idx === undefined) return
    var v = Number(valueOf ? valueOf(item) : 0) || 0
    buckets[idx].value += v
    buckets[idx].count += 1
    total += v
  })

  var maxValue = 0
  buckets.forEach(function (b) {
    b.value = Math.round(b.value * 10) / 10
    if (b.value > maxValue) maxValue = b.value
  })

  return {
    mode:        scaffold.mode,
    windowStart: scaffold.windowStart,
    windowEnd:   scaffold.today,
    totalDays:   scaffold.totalDays,
    total:       Math.round(total * 10) / 10,
    maxValue:    maxValue,
    buckets:     buckets,
  }
}

/**
 * Average any dated readings into the shared buckets — the counterpart to
 * `buildValueTimeline` for values that are levels rather than totals.
 *
 * Summing bodyweight over a week is meaningless; averaging it is the whole
 * point, and it is what makes the chart readable — three weigh-ins in one week
 * become one point, so a busy month reads as a trend instead of a zigzag.
 *
 * A bucket with no readings keeps `avg: null`. That is not zero: the caller has
 * to be able to tell "did not weigh in" from "weighed nothing".
 *
 * @param {{ date: string }[]} items
 * @param {'day'|'week'|'month'} mode
 * @param {(item: any) => number|null} valueOf - the reading one record carries
 * @returns {{
 *   mode: string, windowStart: string, windowEnd: string, totalDays: number,
 *   count: number, avg: number|null, min: number|null, max: number|null,
 *   first: number|null, last: number|null, lastDate: string|null,
 *   buckets: { key: string, start: string, end: string, label: string, fullLabel: string,
 *              avg: number|null, count: number, min: number|null, max: number|null,
 *              last: number|null, lastDate: string|null }[],
 * }}
 */
function buildAverageTimeline(items, mode, valueOf) {
  var scaffold = buildBucketScaffold(mode)
  var buckets  = scaffold.buckets.map(function (b) {
    return Object.assign({}, b, { avg: null, count: 0, min: null, max: null, last: null, lastDate: null, sum: 0 })
  })

  var total = 0, count = 0
  var min = null, max = null
  var earliest = null, latest = null

  ;(items || []).forEach(function (item) {
    if (!item || !item.date) return
    if (item.date < scaffold.windowStart || item.date > scaffold.today) return
    var idx = scaffold.indexByKey[bucketKeyFor(scaffold.mode, item.date)]
    if (idx === undefined) return
    var raw = valueOf ? valueOf(item) : null
    if (raw === null || raw === undefined || raw === '') return
    var v = Number(raw)
    if (isNaN(v)) return

    var b = buckets[idx]
    b.sum += v
    b.count += 1
    if (b.min === null || v < b.min) b.min = v
    if (b.max === null || v > b.max) b.max = v
    // Within a bucket the latest reading wins the `last` slot; ties go to the
    // one encountered first, which for a newest-first log is the newest record.
    if (b.lastDate === null || item.date > b.lastDate) { b.last = v; b.lastDate = item.date }

    total += v
    count += 1
    if (min === null || v < min) min = v
    if (max === null || v > max) max = v
    if (earliest === null || item.date < earliest.date) earliest = { date: item.date, value: v }
    if (latest   === null || item.date > latest.date)   latest   = { date: item.date, value: v }
  })

  buckets.forEach(function (b) {
    b.avg = b.count > 0 ? Math.round((b.sum / b.count) * 10) / 10 : null
    delete b.sum
  })

  return {
    mode:        scaffold.mode,
    windowStart: scaffold.windowStart,
    windowEnd:   scaffold.today,
    totalDays:   scaffold.totalDays,
    count:       count,
    avg:         count > 0 ? Math.round((total / count) * 10) / 10 : null,
    min:         min,
    max:         max,
    first:       earliest ? earliest.value : null,
    last:        latest   ? latest.value   : null,
    lastDate:    latest   ? latest.date    : null,
    buckets:     buckets,
  }
}

function buildAlcoholTimeline(drinkLog, mode) {
  var scaffold = buildBucketScaffold(mode)
  var m        = scaffold.mode
  var today    = scaffold.today
  var indexByKey = scaffold.indexByKey

  var buckets = scaffold.buckets.map(function (b) {
    return Object.assign({}, b, { units: 0, kcal: 0, drinks: 0 })
  })

  var windowStart   = scaffold.windowStart
  var totalDays     = scaffold.totalDays
  var prevEnd       = shiftDate(windowStart, -1)
  var prevStart     = shiftDate(windowStart, -totalDays)

  var totalUnits = 0, totalKcal = 0, prevUnits = 0
  var drinkDays  = {}
  var hasPrevData = false

  ;(drinkLog || []).forEach(function (e) {
    if (!e || !e.date) return
    var units = Number(e.units) || 0
    var kcal  = Number(e.kcal)  || 0
    // Servings, not records: one logged entry can be "4x Beer/Cider". Entries
    // predating the quantity field, or carrying a junk value, count as one.
    var qty   = Number(e.quantity) > 0 ? Number(e.quantity) : 1
    if (e.date <= prevEnd) hasPrevData = true
    if (e.date >= windowStart && e.date <= today) {
      var idx = indexByKey[bucketKeyFor(m, e.date)]
      if (idx !== undefined) {
        buckets[idx].units += units
        buckets[idx].kcal  += kcal
        buckets[idx].drinks += qty
      }
      totalUnits += units
      totalKcal  += kcal
      drinkDays[e.date] = true
    } else if (e.date >= prevStart && e.date <= prevEnd) {
      prevUnits += units
    }
  })

  var maxUnits = 0
  buckets.forEach(function (b) {
    b.units = Math.round(b.units * 10) / 10
    b.kcal  = Math.round(b.kcal)
    if (b.units > maxUnits) maxUnits = b.units
  })

  var drinkingDays = Object.keys(drinkDays).length

  return {
    mode: m,
    buckets: buckets,
    windowStart: windowStart,
    windowEnd: today,
    totalDays: totalDays,
    totalUnits: Math.round(totalUnits * 10) / 10,
    totalKcal:  Math.round(totalKcal),
    prevUnits:  Math.round(prevUnits * 10) / 10,
    hasPrevData: hasPrevData,
    dryDays:    totalDays - drinkingDays,
    drinkingDays: drinkingDays,
    maxUnits:   maxUnits,
    avgUnitsPerWeek: Math.round((totalUnits / (totalDays / 7)) * 10) / 10,
    guideline: alcoholGuideline(m),
  }
}

// ---------------------------------------------------------------------------
// Per-session calorie estimate
// ---------------------------------------------------------------------------

/** Weight entries newest first — the order `estimateSessionKcalMid` expects. */
function sortWeightsDesc(weightEntries) {
  return (weightEntries || []).slice().sort(function (a, b) { return b.date > a.date ? 1 : -1 })
}

/**
 * Mid-point calorie estimate for one cardio session, or null when there is not
 * enough to go on.
 *
 * Prefers what was logged (`cardioKcalLow` / `cardioKcalHigh`), then a swim
 * stroke estimate, then pace-derived METs, then the effort slider. Body weight
 * comes from the most recent weight entry *on or before* the session, so an old
 * session is not costed at today's weight.
 *
 * Lifted out of `CardioStatsCard` so the same number can be totalled for a
 * window and bucketed for the chart — the card's kcal line used to show the
 * window total even with a single week selected.
 *
 * @param {import('./types').Session} session
 * @param {import('./types').WeightEntry[]} sortedWeights - newest first, via sortWeightsDesc
 * @param {number | null} [profileWeight] - fallback when no entry predates the session
 * @returns {number | null}
 */
function estimateSessionKcalMid(session, sortedWeights, profileWeight) {
  if (!session) return null
  var low  = session.cardioKcalLow
  var high = session.cardioKcalHigh

  if (!(low && high)) {
    var metres = deriveSessionMetres(session)
    var wkg = null
    var list = sortedWeights || []
    for (var i = 0; i < list.length; i++) {
      if (list[i].date <= session.date) { wkg = list[i].weight; break }
    }
    if (!wkg && profileWeight) wkg = profileWeight

    if (session.cardioActivity === 'swim' && metres && wkg) {
      var r = getSwimKcalRange(session.cardioStrokeType || null, metres, wkg)
      if (r) { low = r.low; high = r.high }
    } else if (session.cardioDurationMins && wkg) {
      var metRange = metres
        ? getPaceMET(session.cardioActivity, null, metres, session.cardioDurationMins)
        : (session.difficulty ? getMETRange(session.cardioActivity, null, session.difficulty, session.cardioSportKey || null) : null)
      if (metRange) {
        var kcal = estimateCalories(metRange, wkg, session.cardioDurationMins)
        low = kcal.low; high = kcal.high
      }
    }
  }

  if (!(low && high)) return null
  return Math.round((low + high) / 2)
}

// ---------------------------------------------------------------------------
// Calendar day summary
// ---------------------------------------------------------------------------

var DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

var CARDIO_LABEL = {
  swim: 'Swim', run: 'Run', cycle: 'Cycle', row: 'Row',
  walk: 'Walk', sport: 'Sport', other: 'Cardio',
}

/**
 * A send as evidence of grade: a flash or a send. This is what the pyramid
 * credits, a send goal accepts and Best reads. A repeat is not one — it is a
 * problem already sent, so it says nothing new about the grade.
 * @param {string} outcome
 * @returns {boolean}
 */
function isSend(outcome) { return outcome === 'sent' || outcome === 'flashed' }

/**
 * A clean ascent, whether or not it is new: a flash, a send or a repeat. This
 * is what a session's own readings use — its Best, its "N sent" — because they
 * describe what happened on the day, and a repeat was climbed top to bottom.
 * @param {string} outcome
 * @returns {boolean}
 */
function isClean(outcome) { return isSend(outcome) || outcome === 'repeat' }

/**
 * Hardest grade in a list of climbs, by the order its discipline uses — never
 * by string sort, which puts V10 below V2 and 6c+ wherever the `+` lands.
 *
 * `sendsOnly` restricts it to clean ascents — flashes, sends and repeats: the
 * hardest thing climbed, not the hardest thing touched. A session card's
 * level reads the clean one (the level word is about what you can climb, and
 * an attempt is not evidence of that), while its "Tried" line keeps reporting
 * the hardest grade tried.
 *
 * @param {import('./types').Climb[]} climbs
 * @param {boolean} [sendsOnly=true]
 * @returns {string|null}
 */
function hardestGrade(climbs, sendsOnly) {
  var only = sendsOnly !== false
  var best = null, bestIdx = -1
  ;(climbs || []).forEach(function (c) {
    if (!c || !c.grade) return
    if (only && !isClean(c.outcome)) return
    var order = c.discipline === 'boulder' ? V_GRADES : FRENCH_GRADES
    var idx   = order.indexOf(c.grade)
    if (idx > bestIdx) { bestIdx = idx; best = c.grade }
  })
  return best
}

/** Hardest grade sent in a list of climbs, by the order its discipline uses. */
function hardestSend(climbs) {
  return hardestGrade(climbs, true)
}

/**
 * The grade system a climb's grade is written in. Every climb the logger
 * writes carries `gradeSystem`; one that predates it is read from its
 * discipline, so an old V4 still colours as a V4.
 * @param {import('./types').Climb} climb
 * @returns {'v'|'french'}
 */
function climbGradeSystem(climb) {
  if (climb && climb.gradeSystem) return climb.gradeSystem
  return climb && climb.discipline === 'boulder' ? 'v' : 'french'
}

/**
 * One line describing what happened on a day, for the activity calendar's
 * tap-a-day readout: "Thu 20 · Gym 12 sets · 4 climbs to V4 · 2 drinks".
 *
 * The calendar's dots say *that* something happened; this says what. All the
 * data is already on the day's sessions — History renders the same shape.
 *
 * @param {string} dateStr - YYYY-MM-DD
 * @param {import('./types').Session[]} sessions
 * @param {import('./types').DrinkEntry[]} [drinkLog]
 * @returns {{ label: string, parts: string[], isEmpty: boolean }}
 */
function describeDay(dateStr, sessions, drinkLog) {
  var d     = new Date(dateStr + 'T12:00:00')
  var label = DAY_SHORT[d.getDay()] + ' ' + d.getDate()
  var parts = []

  var onDay = (sessions || []).filter(function (s) { return s && s.date === dateStr })

  var gym = onDay.filter(function (s) { return s.type === 'gym' })
  if (gym.length) {
    var sets = 0
    gym.forEach(function (s) {
      ;(s.exercises || []).forEach(function (ex) {
        if (ex.done === false) return
        sets += (ex.sets || []).length
      })
    })
    parts.push(sets > 0 ? 'Gym ' + sets + ' sets' : 'Gym')
  }

  var climbSessions = onDay.filter(function (s) { return s.type === 'climb' })
  if (climbSessions.length) {
    var climbs = []
    climbSessions.forEach(function (s) { climbs = climbs.concat(s.climbs || []) })
    var top = hardestSend(climbs)
    if (climbs.length === 0) parts.push('Climbing')
    else parts.push(climbs.length + (climbs.length === 1 ? ' climb' : ' climbs') + (top ? ' to ' + top : ''))
  }

  onDay.filter(function (s) { return s.type === 'cardio' }).forEach(function (s) {
    var name = CARDIO_LABEL[s.cardioActivity] || 'Cardio'
    // Distance first where it was logged, because it is the thing you set out
    // to do. `min` is spelled out: this line sits beside swim and run
    // distances, and a bare "50m" reads as fifty metres.
    var values = []
    var metres = deriveSessionMetres(s)
    if (metres) values.push(metres >= 1000 ? (metres / 1000).toFixed(1) + ' km' : Math.round(metres) + ' m')
    if (s.cardioDurationMins) values.push(s.cardioDurationMins + ' min')
    parts.push(values.length ? name + ' ' + values.join(' · ') : name)
  })

  var hang = onDay.filter(function (s) { return s.type === 'hangboard' })
  if (hang.length) parts.push(hang.length > 1 ? hang.length + ' hangboard' : 'Hangboard')

  // Any type the list above does not know about still gets named, so a new
  // session type is never silently missing from the readout.
  var known = { gym: true, climb: true, cardio: true, hangboard: true }
  var others = {}
  onDay.forEach(function (s) { if (!known[s.type]) others[s.type] = (others[s.type] || 0) + 1 })
  Object.keys(others).forEach(function (t) {
    parts.push(others[t] > 1 ? others[t] + ' ' + t : t.charAt(0).toUpperCase() + t.slice(1))
  })

  var units = 0
  ;(drinkLog || []).forEach(function (e) {
    if (e && e.date === dateStr) units += Number(e.units) || 0
  })
  if (units > 0) parts.push((Math.round(units * 10) / 10) + ' units')

  return { label: label, parts: parts, isEmpty: parts.length === 0 }
}

// ---------------------------------------------------------------------------
// Grade comparison
// ---------------------------------------------------------------------------

/**
 * Is `grade` at least as hard as `target`, in the given system?
 *
 * Goal progress used to test `grade === target`, which meant sending *harder*
 * than your goal did not count towards it — a 7a+ scored nothing against a 7a
 * goal, despite comfortably clearing it.
 *
 * Returns false when either grade is unknown to the system, so an unrecognised
 * value can never be counted as a send.
 */
function isGradeAtLeast(grade, target, gradeSystem) {
  var order = gradeSystem === 'v' ? V_GRADES : FRENCH_GRADES
  var gi = order.indexOf(grade)
  var ti = order.indexOf(target)
  if (gi < 0 || ti < 0) return false
  return gi >= ti
}


// ---------------------------------------------------------------------------
// BMI
// ---------------------------------------------------------------------------

/**
 * WHO BMI categories, ascending. `max` is exclusive — a BMI is in the first
 * band whose `max` it falls under, so 25.0 is Overweight, not Healthy.
 */
var BMI_CATS = [
  { max: 18.5,     label: 'Underweight', color: '#4f7ef8', bg: '#eef1ff' },
  { max: 25,       label: 'Healthy',     color: '#2a9d5c', bg: '#edfaf2' },
  { max: 30,       label: 'Overweight',  color: '#d97706', bg: '#fffbeb' },
  { max: Infinity, label: 'Obese',       color: '#ef4444', bg: '#fef2f2' },
]

/** Band for a BMI value. Always returns a category — the last one is open-ended. */
function bmiCategory(bmi) {
  for (var i = 0; i < BMI_CATS.length; i++) {
    if (bmi < BMI_CATS[i].max) return BMI_CATS[i]
  }
  return BMI_CATS[BMI_CATS.length - 1]
}

/**
 * BMI from weight (kg) and height (cm). Returns null when either is missing or
 * non-positive, so callers can test the result rather than guarding the inputs.
 */
function calcBMI(weightKg, heightCm) {
  var w = weightKg || 0
  var h = heightCm || 0
  if (w <= 0 || h <= 0) return null
  var m = h / 100
  return w / (m * m)
}

/**
 * A weight difference as a percentage of the body it belongs to.
 *
 * "1.8 kg to lose" means something different at 60 kg than at 110 kg, and the
 * percentage is the half of that pair that is comparable between people and
 * across a long cut. Always measured against the *current* weight, so the
 * figure answers "how much of me is left to lose" rather than quoting a share
 * of a starting weight the user may be nowhere near any more.
 *
 * Sign is dropped — the label around it already says lose or gain.
 *
 * @param {number} deltaKg - the difference, either direction
 * @param {number} bodyKg  - the weight it is a share of
 * @returns {number | null} - one decimal place, or null when it cannot be taken
 */
function pctOfBodyweight(deltaKg, bodyKg) {
  // Tested before conversion: Number(null) is 0, and a missing difference is
  // not a difference of nothing.
  if (deltaKg === null || deltaKg === undefined || deltaKg === '') return null
  if (bodyKg  === null || bodyKg  === undefined || bodyKg  === '') return null
  var d = Number(deltaKg)
  var b = Number(bodyKg)
  if (!isFinite(d) || !isFinite(b) || b <= 0) return null
  return Math.round((Math.abs(d) / b) * 1000) / 10
}

export {
  V_GRADES, FRENCH_GRADES,
  V_LEVEL, FRENCH_LEVEL, LEVEL_COLOR,
  gradeLevel, gradeColor, filterSessionsByDays,
  calcDisciplineStats, calcConsistentGrade,
  countDisciplineSessions, MIN_WINDOW_SESSIONS,
  calcWeeklyStreak, weekLine, calcBestWeekStreak, mondayOf, todayStr,
  shiftDate, shiftMonth, daysBetween,
  buildPublicProfile, calcAlcoholFreeStreak,
  buildAlcoholTimeline, buildValueTimeline, buildAverageTimeline, TIMELINE_MODES, WINDOW_BUCKET_MODE,
  describeDay, estimateSessionKcalMid, sortWeightsDesc, hardestGrade, hardestSend, climbGradeSystem,
  isSend, isClean,
  getMETRange, estimateCalories, SPORT_MET_VALUES,
  getPaceMET, deriveSessionMetres, getSwimKcalRange, getDistanceKcalRange,
  KCAL_PER_KG_KM,
  BMI_CATS, bmiCategory, calcBMI, pctOfBodyweight,
  isGradeAtLeast,
}
