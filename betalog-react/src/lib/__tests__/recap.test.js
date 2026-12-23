import { describe, it, expect } from 'vitest'
import { sessionRecap, sessionBackground } from '../recap'

var n = 0
function s(date, spec, extra) {
  n++
  var climbs = []
  spec.split(' ').forEach(function (t) {
    var m = /^(?:(\d+)x)?([^:]+):(\w+)$/.exec(t)   // "3xV4:sent"
    var boulder = m[2][0] === 'V'
    for (var i = 0; i < Number(m[1] || 1); i++) {
      climbs.push({ id: n + '-' + climbs.length, grade: m[2], outcome: m[3], attempts: 1, discipline: boulder ? 'boulder' : 'lead', gradeSystem: boulder ? 'v' : 'french' })
    }
  })
  return Object.assign({ id: 's' + n, type: 'climb', date: date, createdAt: date + 'T18:00:00.000Z', climbs: climbs }, extra)
}
function lines(session, before, goals) {
  return sessionRecap(session, [session].concat(before || []), goals).lines.map(function (l) { return l.text })
}

describe('sessionRecap', function () {
  it('sums the session up, and an ordinary one says nothing more', function () {
    var before = [s('2026-12-10', '8xV4:sent 8xV3:sent'), s('2026-12-08', '10xV3:flashed V4:flashed')]
    var r = sessionRecap(s('2026-12-15', '3xV3:flashed V4:flashed V5:attempt V3:repeat'), before, [])
    expect(r.summary).toBe('6 climbs · 4 sent · Best V4 · Tried V5')
    expect(r.lines).toEqual([])
  })

  it('has no comparison to make on a first session', function () {
    expect(lines(s('2026-12-15', 'V2:sent'))).toEqual(['V2 base: 0 of 8 → 1 of 8'])
  })

  it('names a new hardest send once, not also as a first', function () {
    var before = [s('2026-12-10', '8xV4:sent')]
    expect(lines(s('2026-12-15', 'V5:flashed'), before)).toEqual(['Hardest send in your log: V5', 'V5 base: 0 of 8 → 1 of 8'])
  })

  it('names the first send at a grade in four weeks, with the year when it differs', function () {
    var before = [s('2026-12-10', 'V3:sent'), s('2025-11-03', 'V5:sent')]
    expect(lines(s('2026-12-15', 'V5:sent'), before)[0]).toBe('First V5 send logged since 3 November 2025')
    expect(lines(s('2026-12-15', 'V5:sent'), [s('2026-11-25', 'V5:sent')])[0]).not.toContain('First')
  })

  it('names a flash when the send is not news, and never one below the base', function () {
    var before = [s('2026-12-11', '8xV4:sent'), s('2026-10-30', 'V4:flashed V2:flashed')]
    expect(lines(s('2026-12-18', 'V4:flashed V2:flashed'), before)[0]).toBe('First V4 flash logged since 30 October')
    expect(lines(s('2026-12-18', 'V2:flashed'), before)).toEqual([])
  })

  it('says when the base moves', function () {
    var before = [s('2026-12-10', '8xV3:sent 7xV4:sent')]
    expect(lines(s('2026-12-15', 'V4:sent'), before)).toEqual(['Base grade up: V3 → V4'])
  })

  it('says the most climbs since, but not over a couple of sessions', function () {
    var few = ['2026-12-01', '2026-11-20', '2026-11-10'].map(function (d) { return s(d, '5xV3:sent') })
    var big = s('2026-10-23', '12xV3:sent')
    expect(lines(s('2026-12-15', '9xV3:sent'), few.concat([big]))).toEqual(['Most climbs in a session since 23 October'])
    expect(lines(s('2026-12-15', '9xV3:sent'), few.slice(0, 2).concat([big]))).toEqual([])
    expect(lines(s('2026-12-15', '13xV3:sent'), few.concat([big]))).toEqual(['Most climbs in a session in your log'])
  })

  it('puts a goal first, once, and stops at three', function () {
    var goal = { type: 'boulder_grade', kind: 'send', target: 'V5', createdAt: '2026-12-01T09:00:00Z' }
    var before = ['2026-12-10', '2026-12-05', '2026-12-02'].map(function (d) { return s(d, '3xV4:sent') })
    var got = lines(s('2026-12-15', '5xV5:sent'), before, [goal])
    expect(got).toHaveLength(3)
    expect(got[0]).toBe('Goal reached: Send V5')
    expect(lines(s('2026-12-20', 'V5:sent'), [s('2026-12-15', 'V5:sent')], [goal]).join()).not.toContain('Goal')
  })

  it('reads the log as it was: later and unfinished sessions do not count', function () {
    var mine  = s('2026-12-10', 'V5:sent')
    var later = s('2026-12-15', 'V6:sent')
    var open  = s('2026-12-09', 'V7:sent', { endedAt: null })
    expect(lines(mine, [later, open, s('2026-12-01', 'V4:sent')])[0]).toBe('Hardest send in your log: V5')
  })

  it('leaves other kinds of session alone', function () {
    expect(sessionRecap({ id: 'x', type: 'gym', date: '2026-12-15', climbs: [] }, [], []).lines).toEqual([])
  })
})

describe('sessionBackground', function () {
  // The shape of the log behind the first real answer, which got all of this wrong.
  var ill  = [{ id: 'o', kind: 'ill', start: '2026-11-24', end: '2026-12-14' }]
  var goal = { type: 'boulder_grade', kind: 'become', target: 'V5', targetDate: '2027-04-24' }
  var log  = [
    s('2026-12-11', '3xV3:flashed 2xV4:sent', { difficulty: 3, notes: 'Hard cos poorly.' }),
    s('2026-11-04', 'V4:sent V5:attempt'), s('2026-10-30', '2xV5:flashed 6xV4:sent'), s('2026-10-23', 'V3:sent'),
  ]
  var mine = s('2026-12-18', 'V2:flashed V4:flashed')

  it('gives the sessions before it, the break, the grades and the goal', function () {
    var got = sessionBackground(mine, log.concat([mine]), [goal], ill)
    expect(got).toEqual([
      'EARLIER SESSION 2026-12-11 (7 days earlier): 5 climbs · 5 sent · Best V4 | felt Hard | logged during an off period: ill | note "Hard cos poorly."',
      'EARLIER SESSION 2026-11-04 (44 days earlier): 2 climbs · 1 sent · Best V4 · Tried V5',
      'EARLIER SESSION 2026-10-30 (49 days earlier): 8 climbs · 8 sent · Best V5',
      'BREAK: This was climbing session number 1 since an off period ended (ill, 2026-11-24 to 2026-12-14).',
      'BOULDER GRADES: base V4; best V5; the grade above the base is V5, last tried 2026-11-04, last sent 2026-10-30',
      'BOULDER GOAL: Own V5 by 2027-04-24, 2 of 8 sends so far',
    ])
  })

  it('says so when there is nothing before it, and names no break when there was none', function () {
    var got = sessionBackground(mine, [mine], [], [])
    expect(got[0]).toContain('first climbing session')
    expect(got.join()).not.toContain('BREAK')
  })
})
