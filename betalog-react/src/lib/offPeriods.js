/**
 * BetaLog — off periods: stretches the athlete marks as ill, injured, away or
 * deloading.
 *
 * The data-honesty spec §3.6: the log cannot know why nothing was logged, so
 * the athlete says it, and what they said travels with the data. Nothing scores
 * differently because of a period; it is context the coach is shown, so a gap
 * reads as "ill" rather than as dropping off.
 *
 * Pure — no React, no storage.
 */

/** @typedef {import('./types').OffPeriod} OffPeriod */

export var OFF_KINDS = [
  { key: 'ill',     label: 'Ill' },
  { key: 'injured', label: 'Injured' },
  { key: 'away',    label: 'Away' },
  { key: 'deload',  label: 'Deload' },
]

/** @param {string} kind @returns {string} */
export function offKindLabel(kind) {
  var k = OFF_KINDS.filter(function (x) { return x.key === kind })[0]
  return k ? k.label : kind
}

/**
 * Is the period still running on `today`? An open period (no end) runs until
 * the athlete ends it.
 *
 * @param {OffPeriod} p
 * @param {string} today  YYYY-MM-DD
 * @returns {boolean}
 */
export function isOngoing(p, today) {
  return p.start <= today && (!p.end || p.end >= today)
}

/**
 * Periods that touch the window from `fromDate` to today, plus any still open —
 * newest first.
 *
 * @param {OffPeriod[]} periods
 * @param {string} fromDate  YYYY-MM-DD
 * @returns {OffPeriod[]}
 */
export function periodsSince(periods, fromDate) {
  return (periods || [])
    .filter(function (p) { return p && p.start && (!p.end || p.end >= fromDate) })
    .sort(function (a, b) { return a.start > b.start ? -1 : a.start < b.start ? 1 : 0 })
}

/**
 * Whole days a period covers up to `today` (an open one counts to today).
 *
 * @param {OffPeriod} p
 * @param {string} today
 * @returns {number}
 */
export function periodDays(p, today) {
  var end = p.end && p.end < today ? p.end : today
  return Math.max(1, Math.round((new Date(end + 'T00:00:00') - new Date(p.start + 'T00:00:00')) / 86400000) + 1)
}

/**
 * "Ill 12 Nov – 10 Dec · 29 days", "Injured since 9 Oct · ongoing".
 *
 * @param {OffPeriod} p
 * @param {string} today
 * @returns {string}
 */
export function describePeriod(p, today) {
  var label = offKindLabel(p.kind)
  if (!p.end || p.end >= today) {
    return label + ' since ' + shortDate(p.start) + ' · ongoing'
  }
  return label + ' ' + shortDate(p.start) + ' – ' + shortDate(p.end) + ' · ' + periodDays(p, today) + ' days'
}

var MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** @param {string} iso YYYY-MM-DD @returns {string} "12 Nov" */
export function shortDate(iso) {
  var parts = String(iso).split('-')
  return parseInt(parts[2], 10) + ' ' + MONTHS[parseInt(parts[1], 10) - 1]
}

/**
 * What the form may save: a known kind, a start, and an end that is not
 * before the start. Returns the problem, or null.
 *
 * @param {{kind?: string, start?: string, end?: string|null}} p
 * @returns {string|null}
 */
export function periodProblem(p) {
  if (!p || !OFF_KINDS.some(function (k) { return k.key === p.kind })) return 'Choose what kind of break it was'
  if (!p.start) return 'Choose a start date'
  if (p.end && p.end < p.start) return 'The end is before the start'
  return null
}
