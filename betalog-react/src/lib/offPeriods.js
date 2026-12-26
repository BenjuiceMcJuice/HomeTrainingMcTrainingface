/**
 * BetaLog — off periods: stretches the athlete marks as ill, injured, away or
 * deloading.
 *
 * The data-honesty spec §3.6: the log cannot know why nothing was logged, so
 * the athlete says it, and what they said travels with the data. Nothing scores
 * differently because of a period; it is context the coach is shown, so a gap
 * reads as "ill" rather than as dropping off.
 *
 * Illness detail (illness detail spec): what an illness was, how it hit, and
 * the note of an Ill or Injured period are kept on the device only, in
 * `il_offPeriodDetails` keyed by period id. The synced period says there was a
 * break and when; health details never reach Firestore.
 *
 * Pure — no React, no storage.
 */

/** @typedef {import('./types').OffPeriod} OffPeriod */
/** @typedef {import('./types').OffPeriodDetail} OffPeriodDetail */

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
 * The periods that cover a day. An open one runs to today and no further; one
 * with an end still to come covers the days up to it.
 *
 * @param {OffPeriod[]} periods
 * @param {string} date   YYYY-MM-DD
 * @param {string} today
 * @returns {OffPeriod[]}
 */
export function periodsOn(periods, date, today) {
  return (periods || []).filter(function (p) {
    return p && p.start && p.start <= date && date <= (p.end || today)
  })
}

/**
 * "Ill · Flu / fever": the kind, and what it was if this device knows.
 *
 * @param {OffPeriod} p
 * @param {OffPeriodDetail|null} [detail]
 * @returns {string}
 */
export function periodTitle(p, detail) {
  var what = p.kind === 'ill' && detail ? labelOf(ILL_WHAT, detail.what) : null
  return offKindLabel(p.kind) + (what ? ' · ' + what : '')
}

/** "to 14 Dec · 21 days", "1 day", "until 3 Jan", "ongoing": the rest of it, seen from its first day. */
export function periodLength(p, today) {
  if (!p.end) return 'ongoing'
  if (p.end > today) return 'until ' + shortDate(p.end)
  var days = periodDays(p, today)
  return days === 1 ? '1 day' : 'to ' + shortDate(p.end) + ' · ' + days + ' days'
}

/** Kinds whose note is health data, so it is kept on the device, not synced. */
export var LOCAL_NOTE_KINDS = ['ill', 'injured']

/** @param {string} kind @returns {boolean} */
export function isLocalKind(kind) {
  return LOCAL_NOTE_KINDS.indexOf(kind) !== -1
}

/** What an illness was — one choice, optional. */
export var ILL_WHAT = [
  { key: 'cold',    label: 'Cold' },
  { key: 'flu',     label: 'Flu / fever' },
  { key: 'covid',   label: 'COVID' },
  { key: 'stomach', label: 'Stomach' },
  { key: 'chest',   label: 'Chest' },
  { key: 'other',   label: 'Other' },
]

/** How it hit — one choice, optional. Separates a gap from lighter sessions. */
export var ILL_HIT = [
  { key: 'through', label: 'Trained through it' },
  { key: 'stopped', label: "Couldn't train" },
]

function labelOf(list, key) {
  var k = list.filter(function (x) { return x.key === key })[0]
  return k ? k.label : null
}

/**
 * A detail with only known values and a trimmed note, or null when nothing is
 * left. `what` and `hit` belong to Ill periods only.
 *
 * @param {object|null|undefined} d
 * @param {string} kind
 * @returns {OffPeriodDetail|null}
 */
export function cleanDetail(d, kind) {
  if (!d) return null
  var ill  = kind === 'ill'
  var what = ill && labelOf(ILL_WHAT, d.what) ? d.what : null
  var hit  = ill && labelOf(ILL_HIT, d.hit) ? d.hit : null
  var note = d.note ? String(d.note).trim().slice(0, 80) || null : null
  if (!what && !hit && !note) return null
  return { what: what, hit: hit, note: note }
}

/**
 * What the form says, split into the period that is synced and the detail that
 * stays on the device. An Ill or Injured note goes to the detail, and only
 * there: whatever kind it was before, no health note is left on the period.
 *
 * @param {{kind: string, start: string, end: string|null, note?: string, what?: string|null, hit?: string|null}} form
 * @returns {{ period: {kind: string, start: string, end: string|null, note: string|null}, detail: OffPeriodDetail|null }}
 */
export function splitForm(form) {
  var local = isLocalKind(form.kind)
  var note  = form.note ? String(form.note).trim() || null : null
  return {
    period: { kind: form.kind, start: form.start, end: form.end || null, note: local ? null : note },
    detail: local ? cleanDetail({ what: form.what, hit: form.hit, note: note }, form.kind) : null,
  }
}

/**
 * The note to show for a period: the device's for an Ill or Injured one, the
 * period's own otherwise.
 *
 * @param {OffPeriod} p
 * @param {OffPeriodDetail|null|undefined} detail
 * @returns {string|null}
 */
export function periodNote(p, detail) {
  if (isLocalKind(p.kind)) return (detail && detail.note) || p.note || null
  return p.note || null
}

/**
 * The illness labels a period carries on this device: ["Flu / fever", "Couldn't train"].
 *
 * @param {OffPeriod} p
 * @param {OffPeriodDetail|null|undefined} detail
 * @returns {string[]}
 */
export function detailLabels(p, detail) {
  if (p.kind !== 'ill' || !detail) return []
  var out = []
  var what = labelOf(ILL_WHAT, detail.what)
  var hit  = labelOf(ILL_HIT, detail.hit)
  if (what) out.push(what)
  if (hit)  out.push(hit)
  return out
}

/**
 * "Ill 12 Nov – 10 Dec · 29 days", "Injured since 9 Oct · ongoing",
 * "Ill · Flu / fever · couldn't train · 12 – 18 Dec · 7 days" with a detail.
 *
 * @param {OffPeriod} p
 * @param {string} today
 * @param {OffPeriodDetail|null} [detail]
 * @returns {string}
 */
export function describePeriod(p, today, detail) {
  var parts = [offKindLabel(p.kind)]
  if (p.kind === 'ill' && detail) {
    var what = labelOf(ILL_WHAT, detail.what)
    var hit  = labelOf(ILL_HIT, detail.hit)
    if (what) parts.push(what)
    if (hit)  parts.push(hit.charAt(0).toLowerCase() + hit.slice(1))
  }
  var head = parts.length > 1 ? parts.join(' · ') + ' ·' : parts[0]
  if (!p.end || p.end >= today) {
    return head + ' since ' + shortDate(p.start) + ' · ongoing'
  }
  var days = periodDays(p, today)
  return head + ' ' + shortDate(p.start) + ' – ' + shortDate(p.end) + ' · ' + days + (days === 1 ? ' day' : ' days')
}

/**
 * Moves the note of every Ill or Injured period into the device's details
 * (unless the detail already has one) and clears it on the period, so the
 * next sync removes it from the cloud copy. Idempotent.
 *
 * @param {OffPeriod[]} periods
 * @param {Object<string, OffPeriodDetail>} details
 * @returns {{periods: OffPeriod[], details: Object<string, OffPeriodDetail>, changed: boolean}}
 */
export function splitLocalNotes(periods, details) {
  var nextDetails = Object.assign({}, details || {})
  var changed = false
  var nextPeriods = (periods || []).map(function (p) {
    if (!p || !isLocalKind(p.kind) || !p.note) return p
    changed = true
    var had = nextDetails[p.id] || {}
    nextDetails[p.id] = cleanDetail(Object.assign({}, had, { note: had.note || p.note }), p.kind)
    return Object.assign({}, p, { note: null })
  })
  return { periods: nextPeriods, details: nextDetails, changed: changed }
}

/**
 * Does a list of periods (a cloud copy) still carry a note that belongs on the device?
 * @param {OffPeriod[]} periods
 * @returns {boolean}
 */
export function hasLocalNotes(periods) {
  return (periods || []).some(function (p) { return p && isLocalKind(p.kind) && !!p.note })
}

/**
 * Details whose period is still in the list — a period deleted on another
 * device drops its detail here. Run only against the full cloud list.
 *
 * @param {OffPeriod[]} periods
 * @param {Object<string, OffPeriodDetail>} details
 * @returns {Object<string, OffPeriodDetail>}
 */
export function pruneDetails(periods, details) {
  var ids = {}
  ;(periods || []).forEach(function (p) { if (p && p.id) ids[p.id] = true })
  var out = {}
  Object.keys(details || {}).forEach(function (id) { if (ids[id]) out[id] = details[id] })
  return out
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
