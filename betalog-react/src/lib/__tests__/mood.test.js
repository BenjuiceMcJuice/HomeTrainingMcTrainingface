import { describe, it, expect } from 'vitest'
import { MOODS, moodDay, moodLabel, moodOn, setMood, clearMood, editMood, mergeMoods, shouldAskMood, moodReminderEntries, MOOD_QUESTION } from '../mood'
import { mirrorEntries, dueEntries, notificationFor } from '../pushSchedule'

var at = '2026-12-23T08:00:00.000Z'

describe('mood log', function () {
  it('is five words, Rough to Great', function () {
    expect(MOODS.map(function (m) { return m.label })).toEqual(['Rough', 'Meh', 'OK', 'Good', 'Great'])
    expect(moodLabel(2)).toBe('Meh')
    expect(moodLabel(0)).toBeNull()
  })

  it('a day starts at 04:00, across a month end too', function () {
    expect(moodDay(new Date(2026, 11, 24, 0, 30))).toBe('2026-12-23')
    expect(moodDay(new Date(2026, 11, 24, 3, 59))).toBe('2026-12-23')
    expect(moodDay(new Date(2026, 11, 24, 4, 0))).toBe('2026-12-24')
    expect(moodDay(new Date(2027, 0, 1, 1, 0))).toBe('2026-12-31')
  })

  it('is corrected in place or moved, never onto a day that has one', function () {
    var log = setMood(setMood([], '2026-12-21', 4, at), '2026-12-23', 2, at)
    var days = function (l) { return l.map(function (e) { return e.date.slice(8) + ':' + e.score }) }
    expect(days(editMood(log, '2026-12-23', '2026-12-23', 5, at))).toEqual(['21:4', '23:5'])
    expect(days(editMood(log, '2026-12-23', '2026-12-20', 2, at))).toEqual(['20:2', '21:4'])
    expect(editMood(log, '2026-12-23', '2026-12-21', 2, at)).toBe(log)
  })

  it('holds one mood a day: a second tap replaces the score and its time', function () {
    var log = setMood([], '2026-12-23', 2, at)
    log = setMood(log, '2026-12-21', 4, at)
    log = setMood(log, '2026-12-23', 5, '2026-12-23T20:00:00.000Z')
    expect(log).toEqual([
      { date: '2026-12-21', score: 4, loggedAt: at },
      { date: '2026-12-23', score: 5, loggedAt: '2026-12-23T20:00:00.000Z' },
    ])
    expect(moodOn(log, '2026-12-22')).toBeNull()
    expect(clearMood(log, '2026-12-21')).toHaveLength(1)
  })

  it('refuses a score that is not one of the five', function () {
    var log = setMood([], '2026-12-23', 3, at)
    expect(setMood(log, '2026-12-23', 6, at)).toBe(log)
    expect(setMood(log, '2026-12-23', '4', at)).toBe(log)
  })

  it('an import fills empty days, keeps the phone\'s own, and drops junk', function () {
    var log = setMood([], '2026-12-23', 3, at)
    var out = mergeMoods(log, [
      { date: '2026-12-23', score: 1, loggedAt: at },
      { date: '2026-12-20', score: 5, loggedAt: at },
      { date: 'yesterday', score: 5 }, { date: '2026-12-19', score: 9 }, null,
    ])
    expect(out.map(function (e) { return e.date + ':' + e.score })).toEqual(['2026-12-20:5', '2026-12-23:3'])
    expect(mergeMoods(log, undefined)).toBe(log)
  })
})

describe('shouldAskMood', function () {
  var now = new Date(2026, 11, 23, 9, 0)
  function ask(patch, date, path) {
    return shouldAskMood(Object.assign({ moodPrompt: { on: true, skipped: null }, moodLog: [], sessions: [], compEntries: [] }, patch), date || now, path || '/')
  }

  it('asks only when switched on', function () {
    expect(ask({})).toBe(true)
    expect(ask({ moodPrompt: { on: false, skipped: null } })).toBe(false)
    expect(ask({ moodPrompt: undefined })).toBe(false)
  })

  it('asks once: not after an answer or a skip, and again the next day', function () {
    var skipped = { moodPrompt: { on: true, skipped: '2026-12-23' } }
    expect(ask(skipped)).toBe(false)
    expect(ask(skipped, new Date(2026, 11, 24, 0, 30))).toBe(false)
    expect(ask(skipped, new Date(2026, 11, 24, 4, 0))).toBe(true)
    expect(ask({ moodLog: setMood([], '2026-12-23', 3, at) })).toBe(false)
  })

  it('stays out of a session in progress, but not one left open on another day', function () {
    expect(ask({ sessions: [{ type: 'climb', date: '2026-12-23', endedAt: null }] })).toBe(false)
    expect(ask({ sessions: [{ type: 'gym', date: '2026-12-23', endedAt: null }] })).toBe(false)
    expect(ask({ sessions: [{ type: 'climb', date: '2026-12-20', endedAt: null }] })).toBe(true)
    expect(ask({ sessions: [{ type: 'climb', date: '2026-12-23', endedAt: at }] })).toBe(true)
  })

  it('stays out of competitions: their pages, and one that is running', function () {
    expect(ask({}, now, '/comp')).toBe(false)
    expect(ask({}, now, '/comp/CP-ABCDE/card')).toBe(false)
    var ms = now.getTime()
    expect(ask({ compEntries: [{ startMs: ms - 1000, endMs: ms + 1000 }] })).toBe(false)
    expect(ask({ compEntries: [{ startMs: ms - 2000, endMs: ms - 1000 }, { startMs: null, endMs: null }] })).toBe(true)
  })
})

describe('the daily mood notification', function () {
  it('is nothing without a valid time', function () {
    expect(moodReminderEntries(null, 'Europe/London')).toEqual([])
    expect(moodReminderEntries({ on: true, skipped: null }, 'Europe/London')).toEqual([])
    expect(moodReminderEntries({ on: true, remindTime: '8am' }, 'Europe/London')).toEqual([])
  })

  it('goes through the push Worker\'s own rules as an entry due every day, and carries no mood', function () {
    var mirror = mirrorEntries(moodReminderEntries({ on: false, skipped: '2026-12-22', remindTime: '08:00' }, 'Europe/London'))
    expect(mirror).toEqual([{ id: 'mood', routineId: 'mood', routineName: MOOD_QUESTION, days: [1, 2, 3, 4, 5, 6, 7], remindTimes: ['08:00'], tz: 'Europe/London' }])
    var due = dueEntries(mirror, Date.parse('2026-12-26T08:03:00Z'), {})
    expect(due).toHaveLength(1)
    expect(dueEntries(mirror, Date.parse('2026-12-26T08:08:00Z'), { 'mood@08:00': '2026-12-26' })).toEqual([])
    expect(dueEntries(mirror, Date.parse('2026-07-01T07:00:00Z'), {})).toHaveLength(1)   // 08:00 BST
    var note = notificationFor(due[0].entry, due[0].time)
    expect([note.title, note.url, note.entryId]).toEqual([MOOD_QUESTION, '/log?routine=mood', 'mood'])
  })
})
