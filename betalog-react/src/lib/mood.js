/**
 * Mood — one score a day, 1 to 5, kept on this phone (mood log spec). Pure, no
 * React.
 *
 * The number is what is stored; the words are only labels, so they can change
 * without touching the log. A day with no entry is blank: never OK, never bad.
 *
 * A mood's day rolls over at 04:00, not midnight. That is a deliberate exception
 * to `dates.js`: opening the app at 00:30 is the end of a day, and asking then
 * would score one that has barely started.
 */
import { localIso } from './dates'
import { isOpenSession } from './sessions'
import { isValidRemindAt } from './reminders'

/** @typedef {import('./types').MoodEntry} MoodEntry */
/** @typedef {import('./types').MoodPrompt} MoodPrompt */

export var MOOD_QUESTION = 'How are you feeling today?'
export var MOODS = [
  { score: 1, label: 'Rough' },
  { score: 2, label: 'Meh' },
  { score: 3, label: 'OK' },
  { score: 4, label: 'Good' },
  { score: 5, label: 'Great' },
]
export var DAY_STARTS_HOUR = 4

/** @returns {string|null} the word for a score */
export function moodLabel(score) {
  var m = MOODS.filter(function (x) { return x.score === score })[0]
  return m ? m.label : null
}

/** The day a moment belongs to, as `YYYY-MM-DD`; before 04:00 it is the day before. */
export function moodDay(date) {
  var d = new Date(date.getTime())
  if (d.getHours() < DAY_STARTS_HOUR) d.setDate(d.getDate() - 1)
  return localIso(d)
}

function isEntry(e) {
  return !!e && /^\d{4}-\d{2}-\d{2}$/.test(e.date) && moodLabel(e.score) !== null
}

/** @returns {MoodEntry|null} */
export function moodOn(log, date) {
  return (log || []).filter(function (e) { return e && e.date === date })[0] || null
}

/**
 * The log with one day's mood set. A day holds one: a new score replaces the
 * old, and takes the time it was tapped, so a mood filled in days later can be
 * told from one logged that day.
 *
 * @param {MoodEntry[]} log
 * @param {string} date
 * @param {number} score
 * @param {string} at  ISO timestamp
 * @returns {MoodEntry[]} oldest first; the same log if the score is not one of ours
 */
export function setMood(log, date, score, at) {
  var entry = { date: date, score: score, loggedAt: at }
  if (!isEntry(entry)) return log || []
  return clearMood(log, date).concat([entry]).sort(byDate)
}

/** The log without one day's mood. */
export function clearMood(log, date) {
  return (log || []).filter(function (e) { return e && e.date !== date })
}

/**
 * One mood corrected from History: its score, its day, or both. Moving it onto a
 * day that already has a mood changes nothing, so a correction never costs
 * another day's entry.
 */
export function editMood(log, from, to, score, at) {
  if (from !== to && moodOn(log, to)) return log
  return setMood(clearMood(log, from), to, score, at)
}

function byDate(a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0 }

/**
 * An export's moods added to this phone's. The export is the only backup mood
 * has, so importing one brings it back; a day this phone already holds is kept.
 *
 * @param {MoodEntry[]} log
 * @param {*} imported  whatever the file held
 * @returns {MoodEntry[]}
 */
export function mergeMoods(log, imported) {
  if (!Array.isArray(imported)) return log || []
  return imported.filter(isEntry).reduce(function (acc, e) {
    return moodOn(acc, e.date) ? acc : setMood(acc, e.date, e.score, e.loggedAt || null)
  }, log || [])
}

/** The reminder's id in the push mirror and in its link. `public/sw.js` knows it too. */
export var MOOD_ENTRY_ID = 'mood'
export var MOOD_REMIND_DEFAULT = '08:00'

/**
 * The daily notification as a schedule entry, which is all the push Worker
 * sends: every day, at the athlete's time. It says that they want asking and
 * when, never what they answered, so it also comes on a day already logged.
 *
 * @param {MoodPrompt|null} prompt
 * @param {string|null} tz  the device's zone now, so the reminder follows it
 * @returns {import('./types').ScheduleEntry[]} one entry, or none
 */
export function moodReminderEntries(prompt, tz) {
  var time = prompt && prompt.remindTime
  if (!isValidRemindAt(time)) return []
  return [{
    id: MOOD_ENTRY_ID, routineId: MOOD_ENTRY_ID, routineName: MOOD_QUESTION,
    days: [1, 2, 3, 4, 5, 6, 7], remindTimes: [time], tz: tz,
  }]
}

/** Is a competition this account entered running now? */
function compRunning(entries, nowMs) {
  return (entries || []).some(function (c) {
    return !!c && !!c.startMs && !!c.endMs && c.startMs <= nowMs && nowMs <= c.endMs
  })
}

/**
 * Ask for today's mood as the app opens? Only when the athlete switched it on,
 * the day has no mood and was not skipped, and nothing is going on: no
 * competition, and no session of today's still open. An open session from
 * another day is one somebody forgot to finish, and does not count.
 *
 * @param {import('./types').BetaLogData} data
 * @param {Date} date      now
 * @param {string} pathname
 * @returns {boolean}
 */
export function shouldAskMood(data, date, pathname) {
  var prompt = data.moodPrompt || {}
  var day = moodDay(date)
  if (!prompt.on || prompt.skipped === day || moodOn(data.moodLog, day)) return false
  if (pathname === '/comp' || pathname.indexOf('/comp/') === 0) return false
  if (compRunning(data.compEntries, date.getTime())) return false
  var today = localIso(date)
  return !(data.sessions || []).some(function (s) {
    return isOpenSession(s) && (s.date === today || s.date === day)
  })
}
