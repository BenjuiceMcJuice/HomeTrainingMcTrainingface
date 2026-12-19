import { localToday } from './dates'
/**
 * Pure helpers for schedule reminders.
 *
 * An entry carries a list of reminder times (`remindTimes`), so one routine can
 * nudge morning and evening without occupying two of the three schedule slots.
 * Entries written before this shipped carry a single `remindAt` string instead;
 * `entryTimes` reads both, which is what lets a Worker keep sending from a KV
 * mirror written by the old code until the app next syncs.
 *
 * No React imports here: this is safe to use from storage.js and, later, from the
 * Worker that builds the calendar feed.
 */

/**
 * The first date on or after `fromIso` whose weekday is in `days`.
 *
 * This anchors DTSTART once, when the reminder is set. Recomputing it per request
 * would give the same UID a moving DTSTART on every refresh.
 * @param {number[]} days    - 1=Monday … 7=Sunday
 * @param {string} fromIso   - "YYYY-MM-DD"
 * @returns {string}           "YYYY-MM-DD" — `fromIso` itself when days is empty
 */
/**
 * The schedule can hold a climbing session as well as routines (2026-10-11).
 * It is an entry whose `routineId` is this constant: Due today opens Log on
 * Climb, adherence and the Shameometer credit any climb session logged on the
 * day, and a push reminder names it. There is no routine behind it.
 */
export var CLIMB_ENTRY_ID   = 'climb'
export var CLIMB_ENTRY_NAME = 'Climbing'

/** @param {object|null} entry */
export function isClimbEntry(entry) {
  return !!entry && entry.routineId === CLIMB_ENTRY_ID
}

export function firstMatchingDay(days, fromIso) {
  if (!days || !days.length) return String(fromIso).slice(0, 10)
  var parts = String(fromIso).slice(0, 10).split('-')
  var d = new Date(Date.UTC(+parts[0], +parts[1] - 1, +parts[2]))
  for (var i = 0; i < 7; i++) {
    var dow = d.getUTCDay() === 0 ? 7 : d.getUTCDay()
    if (days.indexOf(dow) >= 0) return d.toISOString().slice(0, 10)
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return String(fromIso).slice(0, 10)
}

var TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/

/**
 * True if `value` is a "HH:MM" 24h local time.
 * @param {unknown} value
 * @returns {boolean}
 */
export function isValidRemindAt(value) {
  return typeof value === 'string' && TIME_RE.test(value)
}

/**
 * The device's IANA timezone, e.g. "Europe/London".
 *
 * Stored alongside remindAt because a Worker runs in UTC: without it a reminder
 * is an hour out for half the year.
 * @returns {string | null}
 */
export function localTimeZone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || null
  } catch {
    return null
  }
}

/**
 * Every valid reminder time on an entry, earliest first, de-duplicated.
 *
 * The single source of truth for "when does this entry fire". Reads the legacy
 * `remindAt` string when `remindTimes` is absent, so old data and old mirrors
 * keep working without a migration having to run first.
 * @param {import('./types').ScheduleEntry} entry
 * @returns {string[]} "HH:MM" times, sorted (lexicographic order is chronological)
 */
export function entryTimes(entry) {
  if (!entry) return []
  var raw = Array.isArray(entry.remindTimes) ? entry.remindTimes : []
  if (!raw.length && entry.remindAt) raw = [entry.remindAt]
  var seen = {}
  var out = []
  for (var i = 0; i < raw.length; i++) {
    if (!isValidRemindAt(raw[i]) || seen[raw[i]]) continue
    seen[raw[i]] = true
    out.push(raw[i])
  }
  return out.sort()
}

/**
 * Set or clear an entry's reminder times, returning a new entry.
 *
 * An empty or all-invalid list clears the reminder: the keys are deleted rather
 * than set to null, so "no reminder" stays the absence the .ics builder tests for.
 * The legacy `remindAt` is dropped on every write, so an entry is never carrying
 * both representations at once.
 *
 * `remindFrom` is the first scheduled day at the time the entry was made —
 * adherence counts nothing before it — set once, at the first scheduled
 * day on or after today. It is preserved if already set: recomputing it would give
 * the same event a moving start date on every refresh.
 * @param {import('./types').ScheduleEntry} entry
 * @param {string[] | null | undefined} times - "HH:MM" local, 24h
 * @param {string | null} [tz]                - defaults to the device timezone
 * @param {string} [todayIso]                 - "YYYY-MM-DD", defaults to today
 * @returns {import('./types').ScheduleEntry}
 */
export function withReminderTimes(entry, times, tz, todayIso) {
  var next = Object.assign({}, entry)
  delete next.remindAt
  var valid = entryTimes({ remindTimes: Array.isArray(times) ? times : [] })
  if (!valid.length) {
    delete next.remindTimes
    delete next.tz
    return next // remindFrom is kept: it is the start of the commitment, not the alarm
  }
  next.remindTimes = valid
  next.tz = tz === undefined ? localTimeZone() : tz
  if (!next.tz) delete next.tz
  if (!next.remindFrom) {
    next.remindFrom = firstMatchingDay(next.days, todayIso || localToday())
  }
  return next
}

/**
 * Set or clear a single reminder time. Thin wrapper over `withReminderTimes`,
 * kept because most callers still set one time.
 * @param {import('./types').ScheduleEntry} entry
 * @param {string | null | undefined} remindAt
 * @param {string | null} [tz]
 * @param {string} [todayIso]
 * @returns {import('./types').ScheduleEntry}
 */
export function withReminder(entry, remindAt, tz, todayIso) {
  return withReminderTimes(entry, remindAt ? [remindAt] : [], tz, todayIso)
}

/**
 * Entries ordered by their earliest reminder time, first first. Entries with no
 * reminder keep their relative order and sit at the end.
 * @param {import('./types').ScheduleEntry[]} entries
 * @returns {import('./types').ScheduleEntry[]}
 */
/**
 * The schedule without any entry for a routine — what deleting the routine
 * leaves. Before 2026-10-11 nothing removed them: the Dashboard chip opened
 * nothing, reminders kept firing and adherence kept scoring a missed day for a
 * routine that no longer existed. Tolerates the legacy non-array shape.
 * @param {object[]|object|null} schedule
 * @param {string} routineId
 */
export function scheduleWithoutRoutine(schedule, routineId) {
  if (!Array.isArray(schedule)) return schedule
  return schedule.filter(function (e) { return !e || e.routineId !== routineId })
}

/**
 * The schedule with a routine's denormalised name brought up to date after a
 * rename. The calendar feed, push reminders and the Dashboard all read
 * `routineName`, so a rename that did not reach it kept the old name on all three.
 * @param {object[]|object|null} schedule
 * @param {string} routineId
 * @param {string} name
 */
export function scheduleWithRoutineName(schedule, routineId, name) {
  if (!Array.isArray(schedule)) return schedule
  return schedule.map(function (e) {
    if (!e || e.routineId !== routineId || e.routineName === name) return e
    return Object.assign({}, e, { routineName: name })
  })
}

export function sortByRemindAt(entries) {
  return (entries || []).slice().sort(function (a, b) {
    var at = entryTimes(a)[0] || null
    var bt = entryTimes(b)[0] || null
    if (at === bt) return 0
    if (at === null) return 1
    if (bt === null) return -1
    return at < bt ? -1 : 1
  })
}
