/**
 * Which grades the climb logger offers first (BTL-B181).
 *
 * The ladder runs to V17 and 9c; most of it is never logged. This picks the
 * stretch a climber uses: from three grades below the base to two above the
 * best send, both read by `currentReading`, so it follows the same pyramid as
 * every other screen. The rest is behind *All*.
 *
 * Pure. No React imports.
 */

import { currentReading } from './goals'
import { isOpenClimbSession } from './sessions'
import { V_GRADES, FRENCH_GRADES } from './stats'

/** Grades below the base, and above the best send. */
export var GRADES_BELOW = 3
export var GRADES_ABOVE = 2

/** Never fewer than this, so a new or narrow log still has somewhere to go. */
export var MIN_GRADES = 7

/** Long enough to mean "ever", for a log with nothing in the pyramid's window. */
var ALL_TIME_DAYS = 36500

export function gradeLadder(discipline) {
  return discipline === 'boulder' ? V_GRADES : FRENCH_GRADES
}

/**
 * The grades to show, in ladder order. The base and best come from the
 * pyramid's window, or from the whole log after a long break; with nothing
 * sent, the hardest grade being worked stands in, and with nothing logged the
 * ladder starts at the bottom.
 *
 * The session being logged is left out (it is open until *Done*), so a new
 * best cannot move the buttons under your thumb half-way through.
 *
 * @param {import('./types').Session[]} sessions
 * @param {import('./types').Discipline} discipline - lead and top rope share a reading, as in the pyramid
 * @param {string} [todayIso]
 * @returns {string[]}
 */
export function gradeWindow(sessions, discipline, todayIso) {
  var ladder   = gradeLadder(discipline)
  var type     = discipline === 'boulder' ? 'boulder_grade' : 'rope_grade'
  var finished = (sessions || []).filter(function (s) { return !isOpenClimbSession(s) })

  function read(windowDays) {
    var r = currentReading(type, finished, { todayIso: todayIso, windowDays: windowDays })
    var best = ladder.indexOf(r.project || r.working)
    if (best === -1) return null
    var base = ladder.indexOf(r.base)
    return { low: base === -1 ? best : Math.min(base, best), high: best }
  }

  var span = read(undefined) || read(ALL_TIME_DAYS)
  if (!span) return ladder.slice(0, MIN_GRADES)

  var from = Math.max(0, span.low - GRADES_BELOW)
  var to   = Math.min(ladder.length - 1, span.high + GRADES_ABOVE)
  // Too narrow, near either end of the ladder: grow upwards, then down.
  to   = Math.min(ladder.length - 1, Math.max(to, from + MIN_GRADES - 1))
  from = Math.max(0, Math.min(from, to - MIN_GRADES + 1))
  return ladder.slice(from, to + 1)
}
