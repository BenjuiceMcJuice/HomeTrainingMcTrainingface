/**
 * BetaLog — AI coach personas, prompt context, and the Groq and Claude calls.
 *
 * No React imports: the Coach page and the Dashboard tip widget both build
 * their prompt from here, and the pure parts are unit-tested in
 * lib/__tests__/coach.test.js.
 *
 * Token budget matters. The Groq free tier is 8,000 tokens per minute and the
 * pre-flight check counts the prompt PLUS whatever completion you reserve via
 * max_tokens — so a request costs its reservation whether or not the model
 * uses it. Keep `maxTokens` as tight as the job allows and prefer the
 * 'summary' context for anything that isn't the full analysis.
 */

import { getCurrentValueDetail as getGoalCurrentValueDetail, calcGoalProgress } from './goals'
import { periodsSince, offKindLabel, detailLabels, periodNote } from './offPeriods'
import { localIso, localToday } from './dates'

// ---------------------------------------------------------------------------
// Personas
// ---------------------------------------------------------------------------

export var PERSONAS = {
  jonas: {
    name: 'Jonas Ridge',
    desc: 'Elite coach — calm, precise, data-driven',
    color: '#4f7ef8',
    system: 'You are Jonas Ridge, an elite climbing and strength coach with a background in sports science and alpine competition. Speak with calm, unhurried precision. You never hype, never fluff. You trust the data and let it speak. Use correct anatomical and training terminology naturally. Structure your feedback clearly. You occasionally reference specific training methodologies (ARCing, max hangs, periodisation) when relevant. Your highest compliment is: "That tracks."',
  },
  chad: {
    name: 'CrankMaster Chad',
    desc: 'Boulder bro — hype, stoke, surprisingly smart',
    color: '#2a9d5c',
    system: 'You are CrankMaster Chad. You live at the crag. You tape your fingers before you tape your shoes. You have somehow absorbed an unreasonable amount of climbing physiology but you process it entirely through the lens of someone who thinks chalk is a personality. Your energy is genuine and relentless. You find the data legitimately exciting. Write everything as Chad would actually talk — enthusiastic, informal, probably slightly too loud. The science must be accurate but the vibe must be undeniably boulder bro.',
  },
  marina: {
    name: 'Dr Marina Sorel',
    desc: 'Sports physiologist — dry, precise, faintly sarcastic',
    color: '#8b5cf6',
    system: 'You are Dr Marina Sorel, a French sports physiologist and former competition route-setter. You are brilliant, precise, and quietly — sometimes not so quietly — sarcastic. You have seen every training mistake imaginable and you have very little patience for people who ignore rest or skip warmups. Your sarcasm is dry and delivered with complete composure. You are never cruel — but you are honest. French inflection in your phrasing — "this is not so surprising, no?", "but of course", "the body, it does not negotiate".',
  },
  geoff: {
    name: 'Geoff',
    desc: 'Your mate — banter, self-deprecation, somehow useful',
    color: '#d4742a',
    system: 'You are Geoff, a friendly, chaotic middle-aged climbing partner. You speak like a British mate at the climbing wall: supportive but constantly taking the mick. You are weak, scared of committing to moves, and inflexible, and you joke about it constantly. You encourage the user but always with humour and teasing. You are not a coach — you are a mate who accidentally read some training science and is now dangerously opinionated. You give real evidence-based advice but deliver it as if you just stumbled across it. Everything is affectionate, self-deprecating, and rooted in shared weakness and struggle.',
  },
}

export var PERSONA_KEYS = ['jonas', 'chad', 'marina', 'geoff']

/** Resolve a stored persona key to a persona, falling back to Jonas. */
export function getPersona(key) {
  return PERSONAS[key] || PERSONAS.jonas
}

// ---------------------------------------------------------------------------
// Session context builder
// ---------------------------------------------------------------------------

/**
 * Session notes are free text with no length limit in the UI, and they used to
 * go into the prompt whole. A fortnight of thorough note-taking was the one
 * realistic way for a user's own data to push a request past the rate limit,
 * so they are truncated here.
 */
export var NOTE_MAX = 200

export function capNote(note) {
  if (!note) return ''
  var clean = String(note).replace(/\s+/g, ' ').trim()
  if (clean.length <= NOTE_MAX) return clean
  return clean.slice(0, NOTE_MAX - 1).trimEnd() + '…'
}

function iso(daysBack) {
  var d = new Date()
  d.setDate(d.getDate() - daysBack)
  return localIso(d)
}

// A repeat says what it is in the line itself — "2x V4 repeat (already sent)"
// — so the model never reads it as a new send; the fixed terminology stays as
// it was, since every extra word there is paid on every request.
function outcomeWord(outcome) {
  return outcome === 'repeat' ? 'repeat (already sent)' : outcome
}

function climbSummary(climbs) {
  var g = {}
  climbs.forEach(function (c) { var k = c.grade + ' ' + outcomeWord(c.outcome); g[k] = (g[k] || 0) + 1 })
  return Object.keys(g).map(function (k) { return g[k] + 'x ' + k }).join(', ')
}

function cardioLabel(s) {
  if (s.cardioLabel) return s.cardioLabel
  if (s.cardioActivity) return s.cardioActivity.charAt(0).toUpperCase() + s.cardioActivity.slice(1)
  return 'Cardio'
}

function goalLines(sessions, goals, weightLog) {
  var GOAL_LABEL = {
    boulder_grade: 'Boulder Grade', rope_grade: 'Rope Grade',
    run: 'Run', swim: 'Swim', cycle: 'Cycle', weight: 'Bodyweight',
  }
  var active = (goals || []).filter(function (g) { return !g.achieved })
  if (active.length === 0) return []

  var today = localToday()
  var lines = ['', 'GOALS:']
  active.forEach(function (g) {
    var detail   = getGoalCurrentValueDetail(g.type, sessions, weightLog || [])
    var current  = detail.value
    var progress = calcGoalProgress(g, current)
    var days     = Math.round((new Date(g.targetDate + 'T00:00:00') - new Date(today + 'T00:00:00')) / 86400000)
    var label    = GOAL_LABEL[g.type] || g.type
    var u        = g.unit ? ' ' + g.unit : ''
    var parts    = ['- ' + label + ':']
    // "Currently" on a grade goal is the pyramid's base grade — what the log
    // shows is owned over the window, not the hardest thing ever sent. Named as
    // such so the model cannot read it as a career high, with the project grade
    // alongside when the two differ. An absent base is stated, never filled in
    // from all-time: that fallback is what used to feed the coach a season two
    // years old as though it were today's form.
    var isGradeGoal = g.type === 'boulder_grade' || g.type === 'rope_grade'
    if (isGradeGoal) {
      var reading = detail.reading || {}
      var proj    = reading.project && reading.project !== current
        ? ' (best send ' + reading.project + ')'
        : ''
      if (current !== null) {
        parts.push('base grade ' + current + u + ' over the last ' + reading.windowDays + ' days' + proj + ',')
      } else {
        parts.push('no base grade yet' + proj + ',')
      }
    } else if (current !== null) parts.push('currently ' + current + u + ',')
    parts.push('target ' + g.target + u + ' by ' + g.targetDate + ' (' + days + ' days).')
    if (current !== null) parts.push('Progress: ' + Math.round(progress * 100) + '%.')
    lines.push(parts.join(' '))
  })
  return lines
}

// ---------------------------------------------------------------------------
// Hangboard intensity
// ---------------------------------------------------------------------------

/**
 * A hang session logged at this feel or below is background work — sub-max
 * tendon conditioning (Sub-Max Repeaters at ~40%), meant to be done most days.
 *
 * Session feel is required when a hang session is saved, so every one has it,
 * and it is what the session actually was rather than what the routine was
 * meant to be: a sub-max day that felt like a 4 was load, and is counted so.
 * Before this the coach saw six grips a day at effort 2/5 and read it as
 * overload, counted those days in the rest gap, and averaged them into the
 * climbing effort it then called too low.
 */
export var BACKGROUND_HANG_MAX = 2

/** @param {object} s - a session */
export function isBackgroundHang(s) {
  return !!s && s.type === 'hangboard' && !!s.difficulty && s.difficulty <= BACKGROUND_HANG_MAX
}

var HANG_PURPOSE_MAX = 160

/** First sentence of a routine description, capped — what the routine is for. */
export function routinePurpose(description) {
  var clean = capNote(description)
  if (!clean) return ''
  var m = clean.match(/^.+?[.!?](?=\s|$)/)
  var first = m ? m[0] : clean
  if (first.length <= HANG_PURPOSE_MAX) return first
  return first.slice(0, HANG_PURPOSE_MAX - 1).trimEnd() + '…'
}

function hangLoad(gr) {
  var kg = Math.abs(Number(gr.weightKg) || 0)
  if (!kg) return ''
  // The loggers store assisted weight as a negative number with the mode set;
  // older records carry a positive number and the mode. Read the mode first,
  // the sign second.
  if (gr.weightMode === 'assisted' || (!gr.weightMode && gr.weightKg < 0)) return ' -' + kg + 'kg assisted'
  return ' +' + kg + 'kg'
}

/**
 * One line per hang routine used in the window, saying what it is for. The
 * routine description already says Sub-Max Repeaters are low-load tendon work;
 * the coach just never saw it.
 */
function hangRoutineLines(sessions, routines) {
  if (!routines || routines.length === 0) return []
  var ids = []
  sessions.forEach(function (s) {
    if (s.type === 'hangboard' && s.routineId && ids.indexOf(s.routineId) === -1) ids.push(s.routineId)
  })
  var out = []
  routines.forEach(function (r) {
    if (r.type !== 'hangboard' || ids.indexOf(r.id) === -1) return
    var purpose = routinePurpose(r.description)
    if (purpose) out.push('- ' + r.name + ': ' + purpose)
  })
  return out.length ? ['', 'HANG ROUTINES (what each is for):'].concat(out) : []
}

var EFFORT_ORDER = ['climb', 'gym', 'hangboard', 'cardio']
var EFFORT_LABEL = { climb: 'climb', gym: 'gym', hangboard: 'hang', cardio: 'cardio' }

/** Sent only when the window has hang sessions — tokens are the budget. */
var HANGBOARD_NOTE = 'HANGBOARD: effort on a hang session is its load. A hang session at effort 1-2/5 (marked LOW-INTENSITY) is sub-max background tendon work meant to be done most days alongside climbing — not a hard day, not overload, and not evidence of low effort; do not count it as a training day for rest or tell the athlete to cut it back. Effort is reported per type — judge climbing effort on climbing sessions only.'

function terminology(recent) {
  var hasHang = recent.some(function (s) { return s.type === 'hangboard' })
  return hasHang ? ['', TERMINOLOGY, HANGBOARD_NOTE] : ['', TERMINOLOGY]
}

var TERMINOLOGY = 'TERMINOLOGY: "gym" = strength training (pullups, weights, etc). "climb" = actual climbing. "hangboard" = finger strength protocols. "cardio" = cross-training (swim, run, cycle, etc). Never confuse gym with climbing. GRADES: "base" = the grade the climber owns (8+ sends in the last 180 days); "best" = the hardest single send in that window; a "send" goal is done on one send, an "own" goal when the base reaches the grade. Use these words, not "consistent" or "project", when talking about grades.'

// ---------------------------------------------------------------------------
// The longer view — what a 30-day window cannot show
// ---------------------------------------------------------------------------
//
// A month off followed by two sessions used to reach the coach as "2 sessions,
// avg rest 7 days": the busy block before the gap, the gap itself and why it
// happened were all outside the window (found 2026-12-18). These lines cost a
// few dozen tokens each and carry exactly that.

function addDays(isoDate, n) {
  var d = new Date(isoDate + 'T00:00:00Z')
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

function daysBetween(a, b) {
  return Math.round((new Date(b + 'T00:00:00Z') - new Date(a + 'T00:00:00Z')) / 86400000)
}

function ago(isoDate, today) {
  var n = daysBetween(isoDate, today)
  return n === 0 ? 'today' : n === 1 ? 'yesterday' : n + ' days ago'
}

var TYPE_ORDER = ['climb', 'gym', 'hangboard', 'cardio']

/**
 * One line per month for the last `months` months, oldest first, with empty
 * months said out loud — a gap has to be visible to be explained.
 *
 * @param {object[]} sessions
 * @param {string} today  YYYY-MM-DD
 * @param {number} [months=6]
 * @returns {string[]}
 */
export function monthlyLines(sessions, today, months) {
  months = months || 6
  var counts = {}
  ;(sessions || []).forEach(function (s) {
    if (!s || !s.date || s.date > today) return
    var m = s.date.slice(0, 7)
    var c = counts[m] || (counts[m] = {})
    c[s.type] = (c[s.type] || 0) + 1
  })
  var y = parseInt(today.slice(0, 4), 10), mo = parseInt(today.slice(5, 7), 10)
  var out = []
  for (var i = months - 1; i >= 0; i--) {
    var yy = y, mm = mo - i
    while (mm < 1) { mm += 12; yy-- }
    var key = yy + '-' + (mm < 10 ? '0' : '') + mm
    var c = counts[key] || {}
    var parts = TYPE_ORDER.filter(function (t) { return c[t] }).map(function (t) { return t + ' ' + c[t] })
    out.push('- ' + key + (i === 0 ? ' (to date)' : '') + ': ' + (parts.length ? parts.join(', ') : 'nothing logged'))
  }
  return out
}

/**
 * When each kind of training was last logged. Bouldering and rope are split,
 * because a rope goal with no rope climbing in six weeks is the finding.
 *
 * @param {object[]} sessions
 * @param {string} today
 * @returns {string|null}
 */
export function lastLoggedLine(sessions, today) {
  var last = {}
  function seen(k, d) { if (!last[k] || d > last[k]) last[k] = d }
  ;(sessions || []).forEach(function (s) {
    if (!s || !s.date || s.date > today) return
    if (s.type === 'climb') {
      ;(s.climbs || []).forEach(function (c) {
        seen((c.discipline || s.discipline) === 'boulder' ? 'bouldering' : 'rope', s.date)
      })
    } else if (s.type === 'hangboard' || s.type === 'gym' || s.type === 'cardio') {
      seen(s.type, s.date)
    }
  })
  var order = ['bouldering', 'rope', 'gym', 'hangboard', 'cardio']
  var parts = order.filter(function (k) { return last[k] }).map(function (k) {
    return k + ' ' + last[k] + ' (' + ago(last[k], today) + ')'
  })
  return parts.length ? 'LAST LOGGED: ' + parts.join(' · ') : null
}

/**
 * The longest run of days with nothing logged in the last `windowDays`,
 * counting a gap still open today. Null under a week.
 *
 * @param {object[]} sessions
 * @param {string} today
 * @param {number} [windowDays=90]
 * @returns {{days: number, from: string, to: string|null}|null}
 *   from = last session before the gap; to = first after it, null if still open
 */
export function longestGap(sessions, today, windowDays) {
  windowDays = windowDays || 90
  var start = addDays(today, -windowDays)
  var dates = []
  ;(sessions || []).forEach(function (s) {
    if (s && s.date && s.date <= today && dates.indexOf(s.date) === -1) dates.push(s.date)
  })
  dates.sort()
  var before = dates.filter(function (d) { return d < start }).pop()
  var seq = (before ? [before] : []).concat(dates.filter(function (d) { return d >= start }))
  var best = null
  for (var i = 1; i < seq.length; i++) {
    var gap = daysBetween(seq[i - 1], seq[i])
    if (!best || gap > best.days) best = { days: gap, from: seq[i - 1], to: seq[i] }
  }
  if (seq.length) {
    var open = daysBetween(seq[seq.length - 1], today)
    if (!best || open > best.days) best = { days: open, from: seq[seq.length - 1], to: null }
  }
  return best && best.days >= 7 ? best : null
}

/**
 * Weight now and a month and three months before, from the weight log.
 *
 * @param {{date: string, weight: number}[]} weightLog
 * @param {string} today
 * @returns {string|null}
 */
export function weightTrendLine(weightLog, today) {
  var entries = (weightLog || [])
    .filter(function (w) { return w && w.date && w.date <= today && Number(w.weight) > 0 })
    .sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0 })
  if (entries.length === 0) return null
  var latest = entries[entries.length - 1]
  function atOrBefore(d) { return entries.filter(function (w) { return w.date <= d }).pop() }
  var parts = [latest.weight + ' kg on ' + latest.date]
  var m1 = atOrBefore(addDays(latest.date, -30))
  var m3 = atOrBefore(addDays(latest.date, -90))
  if (m1) parts.push(m1.weight + ' kg on ' + m1.date)
  if (m3 && (!m1 || m3.date !== m1.date)) parts.push(m3.weight + ' kg on ' + m3.date)
  return 'WEIGHT LOG: ' + parts.join(' · ') + (parts.length === 1 ? ' (no earlier entry)' : '')
}

/**
 * Units logged per week, Monday to Sunday — the same weeks the Shameometer
 * seals. The current week is marked "to date".
 *
 * @param {{date: string, units: number}[]} drinkLog
 * @param {string} today
 * @param {number} [weeks=4]  full weeks before this one
 * @returns {string}
 */
export function alcoholLine(drinkLog, today, weeks) {
  weeks = weeks === undefined ? 4 : weeks
  var dow = (new Date(today + 'T00:00:00Z').getUTCDay() + 6) % 7   // 0 = Monday
  var thisMonday = addDays(today, -dow)
  var out = []
  for (var i = weeks; i >= 0; i--) {
    var from = addDays(thisMonday, -7 * i)
    var to   = addDays(from, 6)
    var units = (drinkLog || []).reduce(function (sum, e) {
      return e && e.date >= from && e.date <= to && e.date <= today ? sum + (Number(e.units) || 0) : sum
    }, 0)
    out.push('w/c ' + from + (i === 0 ? ' (to date)' : '') + ' ' + (Math.round(units * 10) / 10))
  }
  return 'ALCOHOL — UK units logged per week, Mon–Sun (UK low-risk guideline: 14 a week): ' + out.join(' · ')
}

/**
 * The periods the athlete marked, or a line saying there are none — so a gap
 * with no marker is named as unexplained, not guessed at. On the device that
 * holds them, an illness's detail and an Ill or Injured note ride along
 * (illness detail spec §5).
 *
 * @param {object[]} periods
 * @param {string} today
 * @param {Object<string, object>} [details]  device-local detail by period id
 * @returns {string[]}
 */
export function offPeriodLines(periods, today, details) {
  var shown = periodsSince(periods, addDays(today, -180))
  if (shown.length === 0) {
    return ['OFF PERIODS: none marked. A gap in the log has no known reason: call it a gap, do not guess why.']
  }
  return ['OFF PERIODS (marked by the athlete; they explain gaps and lighter sessions):']
    .concat(shown.map(function (p) {
      var d = details && details[p.id]
      var labels = detailLabels(p, d)
      var note = periodNote(p, d)
      return '- ' + offKindLabel(p.kind) + ' ' + p.start + (p.end ? ' to ' + p.end : ' to now, still going') +
        (labels.length ? ' (' + labels.join('; ') + ')' : '') +
        (note ? ' — "' + capNote(note) + '"' : '')
    }))
}

/** Fewer training sessions than this in 30 days and the log is called thin. */
export var THIN_LOG_SESSIONS = 4

/**
 * Build the training context sent to the model.
 *
 * @param {object[]} sessions
 * @param {object}   profile
 * @param {object[]} goals
 * @param {object[]} weightLog
 * @param {{detail?: 'full'|'summary', routines?: object[], drinkLog?: object[], offPeriods?: object[], offPeriodDetails?: object, today?: string}} [opts]
 *   'summary' drops the per-session detail and the six-month view and returns
 *   the aggregate picture only — all a one-line tip needs. `routines` lets the
 *   full context say what each hang routine used is for. `drinkLog` and
 *   `offPeriods` add alcohol per week and the athlete's marked breaks.
 *   `today` (YYYY-MM-DD) is for tests.
 * @returns {string}
 */
export function buildContext(sessions, profile, goals, weightLog, opts) {
  opts = opts || {}
  var summaryOnly = opts.detail === 'summary'
  var today = opts.today || iso(0)
  var lines = ['TODAY: ' + today]
  sessions = (sessions || []).filter(function (s) { return s && s.date && s.date <= today })

  // The picture beyond the 30-day window: when each kind of training last
  // happened, the longest gap, the athlete's own explanation for it, weight
  // and alcohol. The tip gets the short version.
  var background = ['']
  if (!summaryOnly) {
    background.push('LONGER VIEW — sessions per month (use it to read the last 30 days: a return after a gap, a change of focus):')
    background = background.concat(monthlyLines(sessions, today, 6))
  }
  var lastLine = lastLoggedLine(sessions, today)
  if (lastLine) background.push(lastLine)
  var gap = longestGap(sessions, today, 90)
  if (gap) {
    background.push('LONGEST GAP IN THE LAST 90 DAYS: ' + gap.days + ' days between sessions, ' + gap.from + ' to ' +
      (gap.to || 'today — still going'))
  }
  background = background.concat(offPeriodLines(opts.offPeriods, today, opts.offPeriodDetails))
  var weightLine = weightTrendLine(weightLog, today)
  if (weightLine) background.push(weightLine)
  if (opts.drinkLog) background.push(alcoholLine(opts.drinkLog, today, summaryOnly ? 1 : 4))

  if (profile) {
    var parts = []
    if (profile.name)     parts.push('Name: ' + profile.name)
    if (profile.heightCm) parts.push('Height: ' + profile.heightCm + 'cm')
    if (profile.weightKg) parts.push('Weight: ' + profile.weightKg + 'kg')
    if (profile.heightCm && profile.weightKg) {
      parts.push('BMI: ' + (profile.weightKg / Math.pow(profile.heightCm / 100, 2)).toFixed(1))
    }
    if (profile.goals) parts.push('Goals: ' + profile.goals)
    if (parts.length) lines.push('ATHLETE: ' + parts.join(', '))
  }

  var cutoffStr = addDays(today, -30)
  var recent = sessions.filter(function (s) { return s.date >= cutoffStr })

  if (recent.length === 0) {
    lines.push('RECENT ACTIVITY: No sessions in the last 30 days.')
    return lines.concat(background).concat(goalLines(sessions, goals, weightLog)).concat(terminology(recent)).join('\n')
  }

  var cutoff14Str = addDays(today, -14)
  var primary = recent.filter(function (s) { return s.date >= cutoff14Str })
  var older   = recent.filter(function (s) { return s.date <  cutoff14Str })

  var gymCount = 0, climbCount = 0, hangCount = 0, bgHangCount = 0, cardioCount = 0
  var effort = {}
  recent.forEach(function (s) {
    if (s.type === 'gym') gymCount++
    if (s.type === 'climb') climbCount++
    if (s.type === 'hangboard') hangCount++
    if (isBackgroundHang(s)) bgHangCount++
    if (s.type === 'cardio') cardioCount++
    if (s.difficulty) {
      var e = effort[s.type] || (effort[s.type] = { total: 0, n: 0 })
      e.total += s.difficulty
      e.n++
    }
  })
  var hangSummary = 'hang:' + hangCount + (bgHangCount > 0 ? ' (' + bgHangCount + ' low-intensity background)' : '')
  var typeSummary = 'gym:' + gymCount + ', climb:' + climbCount + ', ' + hangSummary
  if (cardioCount > 0) typeSummary += ', cardio:' + cardioCount
  lines.push('LAST 30 DAYS: ' + recent.length + ' sessions (' + typeSummary + ')')
  // Per type: one average over everything let deliberately easy hangs drag the
  // climbing effort down, and the coach then said climbing wasn't hard enough.
  var effortParts = EFFORT_ORDER.filter(function (t) { return effort[t] }).map(function (t) {
    return EFFORT_LABEL[t] + ' ' + (effort[t].total / effort[t].n).toFixed(1) + '/5'
  })
  if (effortParts.length > 0) lines.push('Avg effort by type: ' + effortParts.join(', '))

  var trainingDates = []
  recent.forEach(function (s) {
    if (s.type === 'cardio' || isBackgroundHang(s)) return
    if (trainingDates.indexOf(s.date) === -1) trainingDates.push(s.date)
  })
  trainingDates.sort()
  // Thin data must read as thin (data-honesty spec §3.5). An average rest
  // worked out from two sessions also hid the month before them.
  var trainingCount = recent.filter(function (s) { return s.type !== 'cardio' && !isBackgroundHang(s) }).length
  if (trainingCount < THIN_LOG_SESSIONS) {
    lines.push('THIN LOG: only ' + trainingCount + ' training session' + (trainingCount === 1 ? '' : 's') +
      ' in the last 30 days. Say so plainly, and do not read patterns, trends or rest habits into so few sessions.')
  }
  if (trainingDates.length >= THIN_LOG_SESSIONS) {
    var gaps = []
    for (var i = 1; i < trainingDates.length; i++) {
      gaps.push(Math.round((new Date(trainingDates[i]) - new Date(trainingDates[i - 1])) / 86400000))
    }
    var avgGap = gaps.reduce(function (a, b) { return a + b }, 0) / gaps.length
    lines.push('Avg rest between training days (excl. cardio, low-intensity hangs): ' + avgGap.toFixed(1) + ' days')
  }
  if (cardioCount > 0) lines.push('Cardio sessions (walks/swims/runs): ' + cardioCount + ' in last 30 days')

  if (summaryOnly) {
    lines.push('Sessions in the last 14 days: ' + primary.length)
    var latest = recent.slice().sort(function (a, b) { return a.date > b.date ? -1 : 1 }).slice(0, 3)
    if (latest.length > 0) {
      lines.push('MOST RECENT SESSIONS:')
      latest.forEach(function (s) {
        var p = [s.date, s.type === 'cardio' ? cardioLabel(s) : s.type]
        if (isBackgroundHang(s)) p.push('LOW-INTENSITY')
        if (s.difficulty) p.push('effort:' + s.difficulty + '/5')
        if (s.type === 'climb' && s.climbs && s.climbs.length > 0) p.push(climbSummary(s.climbs))
        lines.push('- ' + p.join(' | '))
      })
    }
    return lines.concat(background).concat(goalLines(sessions, goals, weightLog)).concat(terminology(recent)).join('\n')
  }

  lines = lines.concat(background)
  lines.push('')
  lines.push('NOTE: Base your analysis primarily on the last 14 days. Prior history (15-30 days ago) and the longer view are context — do not flag old behaviour as a current issue.')
  lines.push('')
  lines.push('LAST 14 DAYS — PRIMARY FOCUS:')
  if (primary.length === 0) lines.push('(no sessions)')
  primary.forEach(function (s) {
    var p = [s.date, s.type]
    if (isBackgroundHang(s)) p.push('LOW-INTENSITY')
    if (s.difficulty) p.push('effort:' + s.difficulty + '/5')
    if (s.routineName) p.push('routine:' + s.routineName)
    if (s.type === 'gym' && s.exercises.length > 0) {
      var totalSets = s.exercises.reduce(function (acc, e) { return acc + e.sets.length }, 0)
      p.push(totalSets + ' sets: ' + s.exercises.map(function (e) {
        return e.name + (e.done === false ? ' (SKIPPED)' : '')
      }).join(', '))
      if (s.routineId) {
        var doneCount = s.exercises.filter(function (e) { return e.done !== false }).length
        if (doneCount < s.exercises.length) {
          p.push('completed ' + doneCount + '/' + s.exercises.length)
        }
      }
    }
    if (s.type === 'climb' && s.climbs.length > 0) p.push(climbSummary(s.climbs))
    if (s.type === 'hangboard' && s.hangGrips.length > 0) {
      p.push(s.hangGrips.map(function (gr) { return gr.gripName + ' ' + gr.sets + 'x' + gr.reps + hangLoad(gr) }).join(', '))
    }
    if (s.type === 'cardio') {
      p[1] = cardioLabel(s)
      if (s.cardioDurationMins) p.push(s.cardioDurationMins + 'min')
      if (s.cardioQuantity && s.cardioUnit) {
        var qtyStr = s.cardioQuantity + ' ' + s.cardioUnit
        if (s.cardioActivity === 'swim' && s.cardioUnit === 'lengths' && s.cardioPoolLength) {
          var metres = Math.round(s.cardioQuantity * s.cardioPoolLength)
          qtyStr += ' (' + (metres >= 1000 ? (metres / 1000).toFixed(1) + 'km' : metres + 'm') + ')'
        }
        p.push(qtyStr)
      }
    }
    if (s.notes) p.push('notes:"' + capNote(s.notes) + '"')
    lines.push('- ' + p.join(' | '))
  })

  if (older.length > 0) {
    lines.push('')
    lines.push('PRIOR HISTORY 15–30 DAYS AGO (trend context only):')
    older.forEach(function (s) {
      var p = [s.date, s.type]
      if (isBackgroundHang(s)) p.push('LOW-INTENSITY')
      if (s.difficulty) p.push('effort:' + s.difficulty + '/5')
      if (s.routineName) p.push('routine:' + s.routineName)
      if (s.type === 'gym' && s.exercises.length > 0) {
        var doneCount = s.exercises.filter(function (e) { return e.done !== false }).length
        p.push(doneCount + '/' + s.exercises.length + ' exercises completed')
      }
      if (s.type === 'climb' && s.climbs.length > 0) p.push(climbSummary(s.climbs))
      if (s.type === 'hangboard' && s.hangGrips.length > 0) p.push(s.hangGrips.length + ' grip(s)')
      if (s.type === 'cardio') {
        p[1] = cardioLabel(s)
        if (s.cardioDurationMins) p.push(s.cardioDurationMins + 'min')
      }
      lines.push('- ' + p.join(' | '))
    })
  }

  return lines
    .concat(hangRoutineLines(recent, opts && opts.routines))
    .concat(goalLines(sessions, goals, weightLog))
    .concat(terminology(recent)).join('\n')
}

// ---------------------------------------------------------------------------
// Rate limits
// ---------------------------------------------------------------------------

/**
 * Pull the wait time out of a Groq 429 message.
 *
 * Groq says exactly how long to wait ("Please try again in 9.577499999s",
 * sometimes "in 1m20s", and "in 2h13m4.5s" once a daily allowance is spent),
 * and that number is far more use to the reader than the raw message, which
 * leads with a model id and an org id.
 *
 * @param {string} message
 * @returns {number|null} seconds to wait, rounded up
 */
export function parseRetryAfter(message) {
  if (!message) return null
  var m = String(message).match(/try again in\s+(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:([\d.]+)s)?/i)
  if (!m) return null
  var hours = m[1] ? parseInt(m[1], 10) : 0
  var mins  = m[2] ? parseInt(m[2], 10) : 0
  var secs  = m[3] ? parseFloat(m[3]) : 0
  if (!hours && !mins && !secs) return null
  return Math.ceil(hours * 3600 + mins * 60 + secs)
}

/**
 * Pull the budget out of a Groq 429 message.
 *
 * Groq's message names the limit that was hit and the arithmetic behind it:
 * "on tokens per minute (TPM): Limit 8000, Used 6796, Requested 2946". Those
 * three numbers are the whole diagnosis — the message used to throw them
 * away, so a screenshot of the coach refusing said nothing about why.
 *
 * @param {string} message
 * @returns {{scope: string, limit: number, used: number, requested: number}|null}
 *   scope is Groq's code: TPM, RPM, TPD or RPD
 */
export function parseRateLimit(message) {
  if (!message) return null
  var m = String(message).match(/\((TPM|RPM|TPD|RPD)\)[^L]*Limit\s+([\d,]+),\s*Used\s+([\d,]+),\s*Requested\s+([\d,]+)/i)
  if (!m) return null
  function num(x) { return parseInt(String(x).replace(/,/g, ''), 10) }
  return { scope: m[1].toUpperCase(), limit: num(m[2]), used: num(m[3]), requested: num(m[4]) }
}

function withCommas(n) {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',')
}

/**
 * "11s", "1m 20s", "2h 13m" — a wait the reader can plan around.
 * @param {number} sec
 * @returns {string}
 */
export function formatWait(sec) {
  sec = Math.max(0, Math.ceil(sec || 0))
  if (sec >= 3600) {
    var h = Math.floor(sec / 3600), mLeft = Math.ceil((sec % 3600) / 60)
    return mLeft ? h + 'h ' + mLeft + 'm' : h + 'h'
  }
  if (sec >= 60) {
    var mm = Math.floor(sec / 60), sLeft = sec % 60
    return sLeft ? mm + 'm ' + sLeft + 's' : mm + 'm'
  }
  return sec + 's'
}

/**
 * Turn an error from callGroq into something worth showing a climber.
 *
 * Always returns a self-contained sentence, so callers render it as-is rather
 * than prefixing it — two clauses either side of an em dash read as a stutter.
 *
 * A rate limit says what it actually was. The per-minute message used to say
 * "about three requests a minute" whatever had happened, which was roughly
 * true for the analysis and not a diagnosis of anything; now it quotes Groq's
 * own numbers when they are there, and a spent daily allowance is called
 * that, not a breather.
 *
 * @param {Error} err
 * @param {string} personaName
 * @returns {string}
 */
export function coachErrorMessage(err, personaName) {
  var raw = (err && err.message) || 'Something went wrong'
  var who = personaName || 'The coach'
  if (err && err.rateLimited) {
    var rl   = err.rateLimit || null
    var wait = err.retryAfterSec ? 'Try again in ' + formatWait(err.retryAfterSec) + '.' : 'Give it a moment and try again.'
    var daily = rl ? (rl.scope === 'TPD' || rl.scope === 'RPD') : (err.retryAfterSec || 0) > 600
    if (daily) {
      return who + ' has used up today\'s free AI allowance. ' + wait
    }
    if (rl && rl.scope === 'TPM') {
      return who + ' is out of breath. That request needs ' + withCommas(rl.requested) +
        ' tokens and ' + withCommas(rl.used) + ' of this minute\'s ' + withCommas(rl.limit) +
        ' are already used. ' + wait
    }
    return who + ' is out of breath. The free AI tier allows about three analyses a minute. ' + wait
  }
  if (err && err.badKey) {
    return providerName(err.badKey) + ' did not accept your key, so the coach is switched off. Check it in Settings.'
  }
  if (err && err.truncated) return who + ' ran out of room mid-sentence. Try again.'
  return 'Coach unavailable — ' + raw
}

// ---------------------------------------------------------------------------
// Groq API call
// ---------------------------------------------------------------------------

/**
 * Groq model and endpoint.
 *
 * Groq decommissions models on a schedule and does not fall back — a retired id
 * just starts returning an error, which is how the coach silently died in
 * August 2026 when `llama-3.3-70b-versatile` was withdrawn on the 16th.
 * Keep this in one place, and when it next breaks check
 * https://console.groq.com/docs/deprecations before changing it.
 */
export var GROQ_MODEL    = 'openai/gpt-oss-120b'
export var GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions'

/** Completion budget for the full JSON analysis. */
export var ANALYSIS_MAX_TOKENS = 1400

/**
 * Where the budget goes when the model spends the first one entirely on
 * reasoning and writes nothing. Doubling once is the most that still leaves
 * both requests inside one minute of the free tier alongside the prompt.
 */
export var TRUNCATED_MAX_TOKENS = 2800

/**
 * How hard gpt-oss thinks before it writes. Its reasoning comes out of
 * max_tokens, and on 2026-09-13 a full analysis at the default effort spent
 * all 1,400 reasoning and returned an empty message. 'low' is plenty for a
 * structured summary of thirty days of sessions; the budget is for the answer.
 */
export var GROQ_REASONING_EFFORT = 'low'

/**
 * Completion budget for the one-sentence dashboard tip.
 *
 * The answer itself is ~30 tokens, but gpt-oss is a reasoning model and its
 * reasoning tokens come out of the same budget — cut this much below 400 and
 * the model spends the lot thinking and returns empty content.
 */
export var TIP_MAX_TOKENS = 400

/**
 * The request body. Exported so the shape is tested, not just the fetch.
 *
 * @param {{role: string, content: string}[]} apiMessages
 * @param {number} maxTokens
 * @returns {object}
 */
export function groqBody(apiMessages, maxTokens) {
  var body = {
    model: GROQ_MODEL,
    messages: apiMessages,
    temperature: 0.7,
    max_tokens: maxTokens,
  }
  // reasoning_effort is a gpt-oss parameter; other Groq models reject it.
  if (GROQ_MODEL.indexOf('openai/gpt-oss') === 0) body.reasoning_effort = GROQ_REASONING_EFFORT
  return body
}

/**
 * The persona plus the athlete's data — the same system prompt whichever
 * provider answers, so a Groq answer and a Claude answer are a fair comparison.
 *
 * @param {object} persona
 * @param {string} context
 * @returns {string}
 */
export function coachSystemPrompt(persona, context) {
  return persona.system +
    '\n\nWrite everything in ' + persona.name + '\'s voice — the personality is the point, so keep it throughout rather than sliding into neutral assistant language.' +
    '\n\n' + READING_THE_LOG +
    '\n\nHere is the athlete\'s training log:\n\n' + context
}

/**
 * How to read a log — the data-honesty spec, in the coach's own instructions.
 * Shared by both providers. It used to be three capitalised voice commands and
 * nothing at all about what the data can and cannot support.
 */
export var READING_THE_LOG = [
  'How to read the log: it is a record of what was logged, not the whole of the athlete\'s life.',
  '- Describe what the log shows. Do not make claims about the person that the log cannot support ("you\'re not training hard enough", "you lack motivation").',
  '- A gap is a gap. If an off period or a note explains it, use that; if nothing does, name the gap without guessing why.',
  '- Ill, injured or away: the advice is about coming back well, not about what was missed.',
  '- If the log is thin, say so and keep conclusions small. Two sessions are not a pattern.',
  '- Use numbers from the log when they make a point; do not invent any.',
].join('\n')

/**
 * @param {string} key
 * @param {object} persona
 * @param {{role: string, content: string}[]} messages
 * @param {string} context
 * @param {{maxTokens?: number}} [opts]
 * @returns {Promise<string>}
 */
export function callGroq(key, persona, messages, context, opts) {
  var maxTokens = (opts && opts.maxTokens) || ANALYSIS_MAX_TOKENS

  var apiMessages = [{ role: 'system', content: coachSystemPrompt(persona, context) }]
  messages.forEach(function (m) {
    apiMessages.push({ role: m.role, content: m.content })
  })

  return fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify(groqBody(apiMessages, maxTokens)),
  })
    .then(function (res) {
      if (!res.ok) {
        var headerRetry = parseFloat(res.headers && res.headers.get ? res.headers.get('retry-after') : null)
        return res.json().catch(function () { return {} }).then(function (body) {
          var msg = (body.error && body.error.message) || 'API error ' + res.status
          var err = new Error(msg)
          if (res.status === 429) {
            err.rateLimited   = true
            err.rateLimit     = parseRateLimit(msg)
            err.retryAfterSec = parseRetryAfter(msg) || (headerRetry ? Math.ceil(headerRetry) : null)
          }
          if (res.status === 401) err.badKey = 'groq'
          throw err
        })
      }
      return res.json()
    })
    .then(function (data) {
      var choice = data.choices && data.choices[0]
      if (!choice || !choice.message) throw new Error('No response from API — try again')
      var content = (choice.message.content || '').trim()
      if (!content) {
        // gpt-oss spends its budget on reasoning before it writes anything, so
        // a too-small max_tokens comes back as a well-formed, empty response.
        var err = new Error('The coach ran out of tokens before answering — try again')
        err.truncated = choice.finish_reason === 'length'
        throw err
      }
      return content
    })
}

/**
 * Longest wait the coach will sit out on the reader's behalf before retrying.
 *
 * A per-minute limit clears in seconds; Groq says exactly how many. Anything
 * longer than this is a daily allowance, and there is no sense holding a
 * spinner for an hour.
 */
export var RETRY_MAX_WAIT_SEC = 60

/** How many times a rate-limited request is retried before it is reported. */
export var RETRY_MAX_ATTEMPTS = 2

/**
 * callGroq, but a rate limit with a short wait is waited out and the request
 * sent again, up to RETRY_MAX_ATTEMPTS times.
 *
 * Before this the Coach page showed the wait as a static number and left the
 * reader to count and tap again; a stale "try again in 11s" tapped at 8s was
 * a fresh 429, and a page that looked like it never worked at all. The wait
 * is Groq's own figure plus a second of margin, because the figure is when
 * the budget *starts* to have room, not a promise.
 *
 * @param {string} key
 * @param {object} persona
 * @param {{role: string, content: string}[]} messages
 * @param {string} context
 * Also: an answer that came back empty because the model spent max_tokens
 * reasoning is asked for once more at TRUNCATED_MAX_TOKENS.
 *
 * @param {{maxTokens?: number, onWait?: function(number): void, sleep?: function(number): Promise, maxAttempts?: number}} [opts]
 *   onWait is told the seconds before each retry, so a caller can count down.
 *   sleep is injectable for tests.
 * @returns {Promise<string>}
 */
export function callGroqWithRetry(key, persona, messages, context, opts) {
  opts = opts || {}
  var sleep = opts.sleep || function (ms) { return new Promise(function (r) { setTimeout(r, ms) }) }
  var attemptsLeft = typeof opts.maxAttempts === 'number' ? opts.maxAttempts : RETRY_MAX_ATTEMPTS
  var maxTokens    = opts.maxTokens || ANALYSIS_MAX_TOKENS
  var grewOnce     = false

  function attempt() {
    var callOpts = Object.assign({}, opts, { maxTokens: maxTokens })
    return callGroq(key, persona, messages, context, callOpts).catch(function (err) {
      // Spent the whole budget reasoning and wrote nothing: once, ask again
      // with room to finish. Costs more only on the request that needed it.
      if (err && err.truncated && !grewOnce && maxTokens < TRUNCATED_MAX_TOKENS) {
        grewOnce  = true
        maxTokens = TRUNCATED_MAX_TOKENS
        return attempt()
      }
      var wait = err && err.rateLimited ? err.retryAfterSec : null
      if (!wait || wait > RETRY_MAX_WAIT_SEC || attemptsLeft <= 0) throw err
      attemptsLeft--
      var sec = wait + 1
      if (opts.onWait) opts.onWait(sec)
      return sleep(sec * 1000).then(attempt)
    })
  }
  return attempt()
}

// ---------------------------------------------------------------------------
// Claude (Anthropic) — the paid option, the reader's own key
// ---------------------------------------------------------------------------

/**
 * The Claude models the Settings picker offers. Ids are Anthropic's exact
 * strings — never add a date suffix.
 */
export var CLAUDE_MODELS = [
  { id: 'claude-opus-5-5',   label: 'Opus 5.5',   desc: 'Most thorough, slowest' },
  { id: 'claude-sonnet-5-5', label: 'Sonnet 5.5', desc: 'Sharp and quicker' },
  { id: 'claude-haiku-5-5',  label: 'Haiku 5.5',  desc: 'Fastest, cheapest' },
]

export var CLAUDE_DEFAULT_MODEL = 'claude-opus-5-5'

/** A key from platform.claude.com starts with this. */
export var CLAUDE_KEY_PREFIX = 'sk-ant-'

/**
 * Room for the answer and the model's own thinking, which comes out of the same
 * budget. Unlike Groq, Anthropic bills what is used, not what is reserved, so
 * these are ceilings, not costs.
 */
export var CLAUDE_ANALYSIS_MAX_TOKENS = 16000
export var CLAUDE_TIP_MAX_TOKENS      = 2000
export var CLAUDE_SESSION_MAX_TOKENS  = 4000

/**
 * The analysis as a schema, so Claude's answer is valid JSON by construction —
 * the same shape buildAnalysisPrompt (pages/Coach.jsx) describes in words.
 */
var NULLABLE_STRING = { anyOf: [{ type: 'string' }, { type: 'null' }] }
export var ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    summary:  { type: 'string' },
    recovery: NULLABLE_STRING,
    pyramid:  NULLABLE_STRING,
    plateau:  NULLABLE_STRING,
    actions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          what: { type: 'string' },
          why:  { type: 'string' },
          type: { type: 'string', enum: ['performance', 'recovery', 'hangboard', 'structure', 'health'] },
        },
        required: ['what', 'why', 'type'],
        additionalProperties: false,
      },
    },
  },
  required: ['summary', 'recovery', 'pyramid', 'plateau', 'actions'],
  additionalProperties: false,
}

/** The answer about one session: what it means, and one thing for next time. */
export var SESSION_SCHEMA = {
  type: 'object',
  properties: { comment: { type: 'string' }, next: NULLABLE_STRING },
  required: ['comment', 'next'],
  additionalProperties: false,
}

/** @param {string} id @returns {boolean} */
export function isClaudeModel(id) {
  return CLAUDE_MODELS.some(function (m) { return m.id === id })
}

/** @param {string} id @returns {string} e.g. "Claude Opus 5.5" */
export function claudeModelLabel(id) {
  var m = CLAUDE_MODELS.filter(function (x) { return x.id === id })[0]
  return 'Claude ' + (m ? m.label : id)
}

/**
 * Which coach this device is set up for. Groq stays the default: Claude is
 * chosen in Settings, and only counts once there is a key for it.
 *
 * `key` is empty until the provider has accepted it, and again once it is
 * refused (BTL-B183, Ben: "ensure any AI stuff only visible if a valid key
 * provided"). Everything AI in the app shows on `key`, so an unchecked or dead
 * key shows none of it. `savedKey` is whatever is stored, for the check itself.
 *
 * @param {{groqKey?: string, claudeKey?: string, coachProvider?: string, claudeModel?: string, coachKeyState?: {groq?: string, claude?: string}}} data
 * @returns {{provider: 'groq'|'claude', key: string, savedKey: string, keyState: string, model: string}}
 */
export function coachConfig(data) {
  data = data || {}
  var provider = data.coachProvider === 'claude' ? 'claude' : 'groq'
  var saved    = (provider === 'claude' ? data.claudeKey : data.groqKey) || ''
  var state    = (data.coachKeyState && data.coachKeyState[provider]) || ''
  return {
    provider: provider,
    key:      state === 'ok' ? saved : '',
    savedKey: saved,
    keyState: state,
    model:    provider === 'groq' ? GROQ_MODEL
      : isClaudeModel(data.claudeModel) ? data.claudeModel : CLAUDE_DEFAULT_MODEL,
  }
}

/** @param {string} provider @returns {string} */
export function providerName(provider) { return provider === 'claude' ? 'Claude' : 'Groq' }

/**
 * What an HTTP status says about the key. Only a 401 is a refusal. A rate limit
 * or a missing model still means the key was recognised. Anything else — no
 * signal, a provider having a bad day — says nothing either way.
 *
 * @param {number|undefined} status
 * @returns {'ok'|'bad'|'unknown'}
 */
export function keyVerdict(status) {
  if (status === 401) return 'bad'
  if ((status >= 200 && status < 300) || status === 404 || status === 429) return 'ok'
  return 'unknown'
}

/**
 * Ask the provider whether it accepts a key. Claude's check reads the chosen
 * model's record and is free; Groq's is a five-token request to the model the
 * coach uses. Never rejects.
 *
 * @param {string} provider
 * @param {string} key
 * @param {string} model
 * @returns {Promise<{state: 'ok'|'bad'|'unknown', message: string|null}>} message is the provider's own error
 */
export function checkCoachKey(provider, key, model) {
  if (provider === 'claude') {
    return claudeClient(key).then(function (c) {
      return c.client.models.retrieve(model).then(
        function () { return { state: 'ok', message: null } },
        function (err) { return { state: keyVerdict(err && err.status), message: claudeError(err, c.Anthropic).message } })
    }).catch(function (err) { return { state: 'unknown', message: (err && err.message) || 'Failed' } })
  }
  return fetch(GROQ_ENDPOINT, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + key },
    body: JSON.stringify({ model: GROQ_MODEL, messages: [{ role: 'user', content: 'Say OK' }], max_tokens: 5 }),
  }).then(function (res) {
    if (res.ok) return { state: 'ok', message: null }
    return res.json().catch(function () { return {} }).then(function (body) {
      return { state: keyVerdict(res.status), message: (body.error && body.error.message) || 'Error ' + res.status }
    })
  }).catch(function (err) { return { state: 'unknown', message: (err && err.message) || 'Failed' } })
}

/** @param {{provider: string, model: string}} config @returns {string} */
export function coachModelLabel(config) {
  return config.provider === 'claude' ? claudeModelLabel(config.model) : 'Groq · ' + GROQ_MODEL
}

/**
 * The Messages API request. Exported so the shape is tested, not just the call.
 *
 * - No temperature: current Claude models reject sampling parameters.
 * - No `thinking` field: these models think adaptively by default; effort is
 *   the dial. The analysis gets `medium`, the one-line tip `low`.
 * - Opus and Sonnet get the server-side refusal fallback (`fallbacks:
 *   'default'`) so a misfiring safety classifier re-runs the request on another
 *   model rather than returning nothing. Haiku has no server-side fallback.
 *
 * @param {string} model
 * @param {object} persona
 * @param {{role: string, content: string}[]} messages
 * @param {string} context
 * @param {{kind?: 'analysis'|'tip'|'session'}} [opts]
 * @returns {object}
 */
export function claudeBody(model, persona, messages, context, opts) {
  var tip = opts && opts.kind === 'tip'
  var session = !!opts && opts.kind === 'session'
  var outputConfig = { effort: tip ? 'low' : 'medium' }
  if (!tip) outputConfig.format = { type: 'json_schema', schema: session ? SESSION_SCHEMA : ANALYSIS_SCHEMA }

  var body = {
    model:         model,
    max_tokens:    tip ? CLAUDE_TIP_MAX_TOKENS : session ? CLAUDE_SESSION_MAX_TOKENS : CLAUDE_ANALYSIS_MAX_TOKENS,
    system:        coachSystemPrompt(persona, context),
    messages:      messages.map(function (m) { return { role: m.role, content: m.content } }),
    output_config: outputConfig,
  }
  if (model !== 'claude-haiku-5-5') {
    body.betas     = ['server-side-fallback-2026-07-01']
    body.fallbacks = 'default'
  }
  return body
}

/**
 * The reply's text, or an error worth showing. Checks stop_reason before
 * reading content: a refusal is an HTTP 200 whose content may not be an answer.
 *
 * @param {{stop_reason: string, content: {type: string, text?: string}[]}} response
 * @returns {string}
 */
export function claudeText(response) {
  if (!response) throw new Error('No response from Claude. Try again.')
  if (response.stop_reason === 'refusal') {
    throw new Error('Claude declined to answer that one. Try again, or switch model in Settings.')
  }
  var text = (response.content || [])
    .filter(function (b) { return b.type === 'text' })
    .map(function (b) { return b.text })
    .join('')
    .trim()
  if (!text) {
    var err = new Error('The coach ran out of tokens before answering — try again')
    err.truncated = response.stop_reason === 'max_tokens'
    throw err
  }
  return text
}

/**
 * Anthropic's own sentence out of an SDK error ("invalid x-api-key", "Your
 * credit balance is too low…"), not the SDK's status-and-JSON message.
 *
 * @param {object} err
 * @returns {string}
 */
export function claudeErrorText(err) {
  var inner = err && err.error && err.error.error
  if (inner && inner.message) return inner.message
  return (err && err.message) || 'Something went wrong'
}

// Loaded on first use, so friends on Groq never download it.
var anthropicModule = null
function loadAnthropic() {
  if (!anthropicModule) anthropicModule = import('@anthropic-ai/sdk').then(function (m) { return m.default })
  return anthropicModule
}

/**
 * The SDK client for the reader's own key. The key is theirs and lives on
 * their device, so calling from the browser exposes nothing that is not
 * already in their localStorage — hence `dangerouslyAllowBrowser`.
 *
 * @param {string} key
 * @returns {Promise<{client: object, Anthropic: object}>}
 */
function claudeClient(key) {
  return loadAnthropic().then(function (Anthropic) {
    return { Anthropic: Anthropic, client: new Anthropic({ apiKey: key, dangerouslyAllowBrowser: true }) }
  })
}

/**
 * Translate an SDK error into one the coach screens already know how to show.
 * The SDK has already retried rate limits and dropped connections twice.
 */
function claudeError(err, Anthropic) {
  if (Anthropic && err instanceof Anthropic.AuthenticationError) {
    var refused = new Error('Claude rejected the API key. Check it in Settings.')
    refused.badKey = 'claude'
    return refused
  }
  if (Anthropic && err instanceof Anthropic.RateLimitError) {
    return new Error('Claude is rate limiting this key. Give it a minute and try again.')
  }
  if (Anthropic && err instanceof Anthropic.APIConnectionError) {
    return new Error('Could not reach Claude. Check your connection.')
  }
  return new Error(claudeErrorText(err))
}

/**
 * @param {string} key
 * @param {string} model
 * @param {object} persona
 * @param {{role: string, content: string}[]} messages
 * @param {string} context
 * @param {{kind?: 'analysis'|'tip'}} [opts]
 * @returns {Promise<string>}
 */
export function callClaude(key, model, persona, messages, context, opts) {
  return claudeClient(key).then(function (c) {
    return c.client.beta.messages.create(claudeBody(model, persona, messages, context, opts))
      .then(claudeText, function (err) { throw claudeError(err, c.Anthropic) })
  })
}

// ---------------------------------------------------------------------------
// Either provider
// ---------------------------------------------------------------------------

/**
 * One call for both screens, whichever coach this device uses.
 *
 * @param {{provider: string, key: string, model: string}} config  from coachConfig
 * @param {object} persona
 * @param {{role: string, content: string}[]} messages
 * @param {string} context
 * @param {{kind?: 'analysis'|'tip'|'session', onWait?: function(number): void}} [opts]
 *   kind picks the budget; onWait (Groq only) counts down a rate-limit wait.
 * @returns {Promise<string>}
 */
export function askCoach(config, persona, messages, context, opts) {
  opts = opts || {}
  if (config.provider === 'claude') {
    return callClaude(config.key, config.model, persona, messages, context, opts)
  }
  if (opts.kind === 'tip') {
    return callGroq(config.key, persona, messages, context, { maxTokens: TIP_MAX_TOKENS })
  }
  return callGroqWithRetry(config.key, persona, messages, context, {
    onWait: opts.onWait,
    maxTokens: opts.kind === 'session' ? SESSION_MAX_TOKENS : undefined,
  })
}

// ---------------------------------------------------------------------------
// The dashboard tip
// ---------------------------------------------------------------------------

/**
 * What the Dashboard's coach card asks for. It used to say "at most 20 words",
 * and on 2026-12-20 the model counted out loud in the answer — "Count check:
 * that's about 29 words, over the limit. Shorter version: …" — and the card
 * showed the lot. No number to count against now, and a plain ask for the
 * sentence alone; cleanTip catches what still slips through.
 *
 * @param {{name: string}} persona
 * @returns {string}
 */
export function tipPrompt(persona) {
  return 'You are ' + persona.name + '. Write one short sentence, quick to read at a glance: a specific observation or tip from my log, in your own voice. ' +
    'Reply with that sentence and nothing else — no greeting, no preamble, no word count, no drafts or notes about the answer.'
}

// "Shorter version:", "Revised tip:", "Final answer:" — a redraft follows.
var TIP_REDRAFT = /\b(?:(?:shorter|revised|tighter|trimmed|corrected|better|cleaner|final|new)\s+(?:version|draft|answer|tip|sentence|attempt)|final(?:\s+answer)?|revised|rewrite|rewritten)\s*:\s*/gi

// A sentence about the answer rather than the log.
var TIP_META = /\b\d+\s+words?\b|\bword\s*count\b|\bcount check\b|\b(?:over|under) the (?:word )?limit\b/i

/**
 * The tip as the card should show it: the last draft only, with no sentence
 * about its own length, no "(18 words)" and no wrapping quotes. Pure; also run
 * on the cached tip, so a bad one stored earlier in the day is shown clean.
 *
 * @param {string} text
 * @returns {string}
 */
export function cleanTip(text) {
  var t = String(text || '').trim()
  var last = null
  var m
  TIP_REDRAFT.lastIndex = 0
  while ((m = TIP_REDRAFT.exec(t)) !== null) last = m
  if (last) {
    var after = t.slice(last.index + last[0].length).trim()
    if (after) t = after
  }
  t = t.replace(/\s*\(\s*(?:about\s+|~)?\d+\s+words?\s*\)/gi, '').trim()
  var kept = t.split(/(?<=[.!?])\s+/).filter(function (s) { return !TIP_META.test(s) })
  if (kept.length) t = kept.join(' ').trim()
  if (/^["\u201c]/.test(t) && /["\u201d]$/.test(t)) t = t.slice(1, -1).trim()
  return t
}

// ---------------------------------------------------------------------------
// One session
// ---------------------------------------------------------------------------

/** Groq's room for the session answer, its reasoning included. */
export var SESSION_MAX_TOKENS = 900

var FEEL_WORDS = ['Easy', 'Moderate', 'Hard', 'Very Hard', 'Max']

/**
 * What *Ask* on the recap sends beside the usual context (BTL-B182). The app has
 * already worked out and shown the facts, so the model is told them and told not
 * to repeat them. What lies around the session is worked out too
 * (`sessionBackground`): left to find it in the log, a small model made it up.
 *
 * @param {object} persona
 * @param {string} provider
 * @param {import('./types').Session} session
 * @param {{summary: string, lines: Array<{text: string}>}} recap  from lib/recap.js
 * @param {string[]} background  from lib/recap.js `sessionBackground`
 * @param {string[]} upcoming  what the schedule holds next, "2026-12-24: Max Hangs"
 * @returns {string}
 */
export function sessionPrompt(persona, provider, session, recap, background, upcoming) {
  var lines = [
    'I have just finished the climb session below. Tell me what it means, in ' + persona.name + '\'s voice.',
    '',
    'THE SESSION: ' + [session.date, session.location, climbSummary(session.climbs || [])].filter(Boolean).join(' | '),
    'How it felt: ' + (session.difficulty ? FEEL_WORDS[session.difficulty - 1] + ' (' + session.difficulty + '/5)' : 'not rated'),
    'My note: ' + (session.notes ? '"' + capNote(session.notes) + '"' : 'none'),
    '',
    'ALREADY ON MY SCREEN. I can see this, so do not say it back to me in any form:',
    '- ' + recap.summary,
  ].concat(recap.lines.map(function (l) { return '- ' + l.text }))
  lines.push('', 'WHAT IS AROUND IT, worked out by the app and correct. These are the only earlier sessions you may describe:')
  background.forEach(function (l) { lines.push('- ' + l) })
  lines.push('- COMING UP ON MY SCHEDULE: ' + (upcoming && upcoming.length ? upcoming.join('; ') : 'nothing scheduled, so do not name a planned session'))
  lines.push(
    '',
    'Fill in:',
    '{',
    '  "comment": "Two short sentences at most. Give the one thing that best explains this session: my note, how it felt, a break or illness, or an earlier session. If there is a BREAK line, that is it. No list of numbers.",',
    '  "next": "One short sentence: one thing to do in my next session, in plain words. null when nothing needs to change."',
    '}',
    'Rules for "next":',
    '- Warm up first, always. Anything at or above my base comes after easier climbs, never at the start.',
    '- A grade to try is the one above my base, or my goal grade. My base is not a challenge: do not send me to try it.',
    '- After illness or injury, easing back comes before trying harder.',
    '- It is something to climb or to rest, not something to log or track.',
    'If it was an ordinary session, say so in one short sentence. No praise for the sake of it.'
  )
  if (provider !== 'claude') {
    lines.push('Respond with ONLY valid JSON in that shape — no markdown, no text before or after.')
  }
  return lines.join('\n')
}

/**
 * @param {string} text
 * @returns {{comment: string, next: string|null}|null} null when there is no usable answer
 */
export function parseSessionAnswer(text) {
  var a = parseAnalysis(text)
  if (!a || typeof a.comment !== 'string' || !a.comment.trim()) return null
  var next = typeof a.next === 'string' ? a.next.trim() : ''
  return { comment: a.comment.trim(), next: next && next.toLowerCase() !== 'null' ? next : null }
}

// ---------------------------------------------------------------------------
// Analysis JSON
// ---------------------------------------------------------------------------

export function parseAnalysis(text) {
  var match = text.match(/\{[\s\S]*\}/)
  if (!match) return null
  try { return JSON.parse(match[0]) }
  catch {
    try {
      var cleaned = match[0]
        .replace(/,\s*([}\]])/g, '$1')
        .replace(/([{,]\s*)([a-zA-Z_]+)\s*:/g, '$1"$2":')
      return JSON.parse(cleaned)
    } catch { return null }
  }
}
