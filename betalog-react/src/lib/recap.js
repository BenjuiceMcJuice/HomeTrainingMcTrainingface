/**
 * What a finished climb session changed in the log (BTL-B182, spec
 * `betalog_simpler_to_use_spec.md` §4).
 *
 * Reads the log with and without the session, as of the session's own day, and
 * says the differences — at most three, each one true of the log, never a claim
 * about the climber (`betalog_data_honesty_spec.md`). No AI. An ordinary
 * session has no lines, and that is the right answer.
 *
 * Pure. No React imports.
 */

import { currentReading, goalEvidence, goalKindLabel } from './goals'
import { climbSummaryLine, isOpenSession } from './sessions'
import { isOngoing, offKindLabel } from './offPeriods'
import { FEEL_LABELS } from './sessionFeel'
import { OWN_SENDS } from './pyramid'
import { V_GRADES, FRENCH_GRADES, isSend, daysBetween } from './stats'

export var MAX_LINES = 3

/** "First V5 since…" is news after this many days, not after a week off. */
export var WHILE_DAYS = 28

/** "Most climbs since…" needs this many sessions in between to mean anything. */
export var MIN_BETWEEN = 3

var SYSTEMS = [
  { type: 'boulder_grade', name: 'BOULDER', ladder: V_GRADES,      has: function (c) { return c.discipline === 'boulder' } },
  { type: 'rope_grade',    name: 'ROPE',    ladder: FRENCH_GRADES, has: function (c) { return c.discipline !== 'boulder' } },
]

function longDay(iso, refIso) {
  var opts = { day: 'numeric', month: 'long' }
  if (iso.slice(0, 4) !== refIso.slice(0, 4)) opts.year = 'numeric'
  return new Date(iso + 'T12:00:00').toLocaleDateString('en-GB', opts)
}

/** The finished sessions that came before this one, newest first. */
function sessionsBefore(session, sessions) {
  return (sessions || []).filter(function (s) {
    if (!s || !s.date || s.id === session.id || isOpenSession(s)) return false
    if (s.date !== session.date) return s.date < session.date
    return (s.createdAt || '') <= (session.createdAt || '')
  }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0 })
}

/** The last day a climb passing `test` was logged, or null. `list` is newest first. */
function lastDay(list, test) {
  for (var i = 0; i < list.length; i++) {
    if ((list[i].climbs || []).some(test)) return list[i].date
  }
  return null
}

/** One line about the grades sent in one system: a new best, else the first in a while. */
function gradeLine(session, before, sys, base) {
  var sends = (session.climbs || []).filter(function (c) { return c && sys.has(c) && isSend(c.outcome) })
  var idxs  = sends.map(function (c) { return sys.ladder.indexOf(c.grade) })
  var best  = Math.max.apply(null, idxs.concat([-1]))
  if (best === -1) return null

  var past = -1
  before.forEach(function (s) {
    (s.climbs || []).forEach(function (c) {
      if (c && sys.has(c) && isSend(c.outcome)) past = Math.max(past, sys.ladder.indexOf(c.grade))
    })
  })
  if (past === -1) return null   // the first of its kind: nothing to compare with
  if (best > past) return { kind: 'best', text: 'Hardest send in your log: ' + sys.ladder[best] }

  // Below the base every grade is routine, so only from the base up.
  var floor = base === null ? best : sys.ladder.indexOf(base)
  function firstInAWhile(outcomeOk, word) {
    for (var i = best; i >= floor; i--) {
      var g = sys.ladder[i]
      if (!sends.some(function (c) { return c.grade === g && outcomeOk(c.outcome) })) continue
      var day = lastDay(before, function (c) { return c && sys.has(c) && c.grade === g && outcomeOk(c.outcome) })
      if (day && daysBetween(day, session.date) >= WHILE_DAYS) {
        return { kind: 'grade', text: 'First ' + g + ' ' + word + ' logged since ' + longDay(day, session.date) }
      }
      if (!day && word === 'flash') return { kind: 'grade', text: 'First ' + g + ' flash in your log' }
    }
    return null
  }
  return firstInAWhile(isSend, 'send') || firstInAWhile(function (o) { return o === 'flashed' }, 'flash')
}

function creditedAt(reading, grade) {
  var tier = ((reading.pyramid && reading.pyramid.tiers) || []).filter(function (t) { return t.grade === grade })[0]
  return tier ? tier.credited : 0
}

/** The base moving, or the count towards the next one. */
function baseLine(wasReading, nowReading, sys) {
  if (nowReading.base && nowReading.base !== wasReading.base) {
    return { kind: 'base', text: wasReading.base
      ? 'Base grade up: ' + wasReading.base + ' → ' + nowReading.base
      : 'Your first base grade: ' + nowReading.base }
  }
  var next = nowReading.base ? sys.ladder[sys.ladder.indexOf(nowReading.base) + 1] : nowReading.project
  if (!next) return null
  var was = creditedAt(wasReading, next)
  var is  = creditedAt(nowReading, next)
  return is > was ? { kind: 'base', text: next + ' base: ' + was + ' of ' + OWN_SENDS + ' → ' + is + ' of ' + OWN_SENDS } : null
}

/** The most climbs in one session for a while, or ever. */
function countLine(session, before) {
  var n = (session.climbs || []).length
  var climbing = before.filter(function (s) { return s.type === 'climb' && (s.climbs || []).length })
  var i = climbing.findIndex(function (s) { return s.climbs.length >= n })
  if (i === -1) return climbing.length >= MIN_BETWEEN ? { kind: 'count', text: 'Most climbs in a session in your log' } : null
  if (i < MIN_BETWEEN || daysBetween(climbing[i].date, session.date) < WHILE_DAYS) return null
  return { kind: 'count', text: 'Most climbs in a session since ' + longDay(climbing[i].date, session.date) }
}

/** "15 climbs · 15 sent · Best V4" */
function summaryLine(climbs) {
  var parts = climbSummaryLine(climbs).split(' · ')
  var sent  = climbs.filter(function (c) { return isSend(c.outcome) }).length
  if (sent) parts.splice(1, 0, sent + ' sent')
  return parts.join(' · ')
}

/**
 * @param {import('./types').Session} session - a climb session
 * @param {import('./types').Session[]} sessions - the whole log
 * @param {import('./types').Goal[]} goals
 * @returns {{ summary: string, lines: Array<{kind: string, text: string}> }}
 */
export function sessionRecap(session, sessions, goals) {
  var climbs = (session && session.climbs) || []
  var out = { summary: summaryLine(climbs), lines: [] }
  if (!session || session.type !== 'climb' || !climbs.length) return out

  var before = sessionsBefore(session, sessions)
  var after  = [session].concat(before)
  var day    = session.date

  var goalLines = (goals || []).filter(function (g) {
    var label = goalKindLabel(g)
    if (!label || (g.createdAt && g.createdAt.slice(0, 10) > day)) return false
    if (g.achieved && g.achievedDate && g.achievedDate < day) return false
    return !goalEvidence(g, before, [], day).met && goalEvidence(g, after, [], day).met
  }).map(function (g) { return { kind: 'goal', text: 'Goal reached: ' + goalKindLabel(g) } })

  var grades = [], bases = []
  SYSTEMS.forEach(function (sys) {
    if (!climbs.some(sys.has)) return
    var was = currentReading(sys.type, before, { todayIso: day })
    var is  = currentReading(sys.type, after,  { todayIso: day })
    grades.push(gradeLine(session, before, sys, was.base))
    bases.push(baseLine(was, is, sys))
  })

  out.lines = goalLines.concat(grades, bases, [countLine(session, before)]).filter(Boolean).slice(0, MAX_LINES)
  return out
}

/** How long after an off period a session still counts as coming back from it. */
var BACK_DAYS = 21

/** The off period behind this session, in a sentence, or null. */
function breakLine(session, before, offPeriods) {
  var day = session.date
  var on = (offPeriods || []).filter(function (p) { return p && p.start && isOngoing(p, day) })[0]
  if (on) return 'This session was logged during an off period (' + offKindLabel(on.kind).toLowerCase() + ', from ' + on.start + ').'
  var ended = (offPeriods || []).filter(function (p) {
    return p && p.start && p.end && p.end < day && daysBetween(p.end, day) <= BACK_DAYS
  }).sort(function (a, b) { return a.end < b.end ? 1 : -1 })[0]
  if (!ended) return null
  var since = before.filter(function (s) { return s.type === 'climb' && s.date > ended.end }).length
  return 'This was climbing session number ' + (since + 1) + ' since an off period ended (' +
    offKindLabel(ended.kind).toLowerCase() + ', ' + ended.start + ' to ' + ended.end + ').'
}

/**
 * What the coach needs to know around a session, worked out here rather than
 * left to the model. The first real answer (2026-12-23) described two earlier
 * sessions when it had been given one, got its grades wrong, missed the illness
 * that explained it, and suggested opening the next session on a V4.
 *
 * @param {import('./types').Session} session
 * @param {import('./types').Session[]} sessions
 * @param {import('./types').Goal[]} goals
 * @param {import('./types').OffPeriod[]} offPeriods
 * @returns {string[]}
 */
export function sessionBackground(session, sessions, goals, offPeriods) {
  var before   = sessionsBefore(session, sessions)
  var climbing = before.filter(function (s) { return s.type === 'climb' && (s.climbs || []).length })
  var lines    = []

  climbing.slice(0, 3).forEach(function (s) {
    var parts = [s.date + ' (' + daysBetween(s.date, session.date) + ' days earlier): ' + summaryLine(s.climbs)]
    if (s.difficulty) parts.push('felt ' + FEEL_LABELS[s.difficulty - 1])
    var off = (offPeriods || []).filter(function (p) { return p && p.start && isOngoing(p, s.date) })[0]
    if (off) parts.push('logged during an off period: ' + offKindLabel(off.kind).toLowerCase())
    if (s.notes) parts.push('note "' + String(s.notes).replace(/\s+/g, ' ').trim().slice(0, 200) + '"')
    lines.push('EARLIER SESSION ' + parts.join(' | '))
  })
  if (!climbing.length) lines.push('EARLIER SESSIONS: none, this is the first climbing session logged')

  var off = breakLine(session, before, offPeriods)
  if (off) lines.push('BREAK: ' + off)

  var after = [session].concat(before)
  SYSTEMS.forEach(function (sys) {
    if (!(session.climbs || []).some(sys.has)) return
    var r = currentReading(sys.type, after, { todayIso: session.date })
    var bits = [r.base ? 'base ' + r.base : 'no base yet']
    if (r.project) bits.push('best ' + r.project)
    var next = r.base ? sys.ladder[sys.ladder.indexOf(r.base) + 1] : null
    if (next) {
      var sent  = lastDay(after, function (c) { return c && sys.has(c) && c.grade === next && isSend(c.outcome) })
      var tried = lastDay(after, function (c) { return c && sys.has(c) && c.grade === next })
      bits.push('the grade above the base is ' + next + ', ' + (tried ? 'last tried ' + tried : 'never tried') +
        (tried ? ', ' + (sent ? 'last sent ' + sent : 'never sent') : ''))
    }
    lines.push(sys.name + ' GRADES: ' + bits.join('; '))

    ;(goals || []).forEach(function (g) {
      if (g.type !== sys.type || g.achieved || !goalKindLabel(g)) return
      lines.push(sys.name + ' GOAL: ' + goalKindLabel(g) + (g.targetDate ? ' by ' + g.targetDate : '') +
        (/^Own/.test(goalKindLabel(g)) ? ', ' + Math.min(creditedAt(r, g.target), OWN_SENDS) + ' of ' + OWN_SENDS + ' sends so far' : ''))
    })
  })
  return lines
}
