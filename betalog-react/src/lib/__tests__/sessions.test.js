import { describe, it, expect } from 'vitest'
import { climbSummaryLine, sessionVenue, openClimbSession, isOpenClimbSession, sessionDayLabel, climbSessionFields, lastClimbDiscipline, openGymSession, isOpenGymSession, isOpenSession, gymSessionName, gymProgressLine, gymExercises, finishPatch, sessionAccent } from '../sessions'

function climb(grade, outcome) {
  return { id: grade + outcome, grade: grade, gradeSystem: 'v', discipline: 'boulder', outcome: outcome, attempts: 1 }
}

describe('climbSummaryLine', function () {
  it('says no climbs for an empty session', function () {
    expect(climbSummaryLine([])).toBe('No climbs logged')
    expect(climbSummaryLine(null)).toBe('No climbs logged')
  })

  it('shows the best send and a harder try — Ben\'s 28 Sept session', function () {
    var climbs = []
    for (var i = 0; i < 8; i++) climbs.push(climb('V3', 'flashed'))
    climbs.push(climb('V4', 'sent'), climb('V4', 'attempt'), climb('V5', 'attempt'))
    expect(climbSummaryLine(climbs)).toBe('11 climbs · Best V4 · Tried V5')
  })

  it('reads a lone attempt above the sends as tried, never as the best (BTL-B70)', function () {
    var climbs = []
    for (var i = 0; i < 9; i++) climbs.push(climb('V3', 'flashed'))
    climbs.push(climb('V4', 'attempt'))
    expect(climbSummaryLine(climbs)).toBe('10 climbs · Best V3 · Tried V4')
  })

  it('reads a repeat as climbed, so it can be the best of the day (BTL-B126)', function () {
    expect(climbSummaryLine([climb('V3', 'flashed'), climb('V4', 'repeat'), climb('V5', 'attempt')])).toBe('3 climbs · Best V4 · Tried V5')
  })

  it('leaves out a try at or below the best send', function () {
    expect(climbSummaryLine([climb('V4', 'sent'), climb('V4', 'attempt'), climb('V2', 'attempt')])).toBe('3 climbs · Best V4')
  })

  it('shows only the try when nothing was sent', function () {
    expect(climbSummaryLine([climb('V5', 'attempt'), climb('V4', 'attempt'), climb('V5', 'attempt')])).toBe('3 climbs · Tried V5')
  })

  it('ranks V10 above V2 and says climb for one', function () {
    expect(climbSummaryLine([climb('V2', 'sent'), climb('V10', 'sent')])).toBe('2 climbs · Best V10')
    expect(climbSummaryLine([climb('V5', 'sent')])).toBe('1 climb · Best V5')
  })
})

describe('sessionVenue', function () {
  it('prefers the session location, else the first climb that has one', function () {
    expect(sessionVenue({ location: 'Flashpoint', climbs: [] })).toBe('Flashpoint')
    expect(sessionVenue({ location: null, climbs: [{}, { location: 'Redpoint' }] })).toBe('Redpoint')
    expect(sessionVenue({ location: null, climbs: [] })).toBe('')
    expect(sessionVenue(null)).toBe('')
  })
})

describe('openClimbSession (BTL-B109)', function () {
  function s(id, extra) {
    return Object.assign({ id: id, type: 'climb', date: '2026-09-28', climbs: [], comp: null, endedAt: null,
      createdAt: '2026-09-28T09:00:00.000Z', updatedAt: '2026-09-28T09:00:00.000Z' }, extra)
  }

  it('is null when nothing is open', function () {
    expect(openClimbSession([])).toBe(null)
    expect(openClimbSession(null)).toBe(null)
  })

  it('finds a session saved as you go and not finished', function () {
    expect(openClimbSession([s('a')]).id).toBe('a')
  })

  it('never offers a session from before B76, which has no endedAt at all', function () {
    var old = s('old'); delete old.endedAt
    expect(openClimbSession([old])).toBe(null)
  })

  it('does not offer a finished session', function () {
    expect(openClimbSession([s('a', { endedAt: '2026-09-28T10:00:00.000Z' })])).toBe(null)
  })

  it('keeps a session open across days and hours — no timer closes it', function () {
    expect(openClimbSession([s('a', { date: '2026-09-20', updatedAt: '2026-09-20T09:00:00.000Z' })]).id).toBe('a')
  })

  it('ignores comp sessions and other types', function () {
    expect(openClimbSession([s('c', { comp: { code: 'CP-ABCDE' } }), s('h', { type: 'hangboard' })])).toBe(null)
  })

  it('picks the most recently changed of several, falling back to createdAt', function () {
    var list = [
      s('early', { updatedAt: '2026-09-28T08:00:00.000Z' }),
      s('late',  { updatedAt: '2026-09-28T18:00:00.000Z' }),
      s('none',  { updatedAt: null, createdAt: '2026-09-28T12:00:00.000Z' }),
    ]
    expect(openClimbSession(list).id).toBe('late')
  })
})

describe('sessionDayLabel', function () {
  it('says Today, Yesterday, or the day and date', function () {
    expect(sessionDayLabel('2026-09-28', '2026-09-28')).toBe('Today')
    expect(sessionDayLabel('2026-09-27', '2026-09-28')).toBe('Yesterday')
    expect(sessionDayLabel('2026-09-25', '2026-09-28')).toBe('Fri 25 Sep')
    expect(sessionDayLabel('2026-02-28', '2026-03-01')).toBe('Yesterday')
    expect(sessionDayLabel('', '2026-09-28')).toBe('')
  })
})

describe('climbSessionFields', function () {
  var v3 = climb('V3', 'flashed'), l6 = Object.assign(climb('6a', 'sent'), { discipline: 'lead', gradeSystem: 'french' })

  it('reverses the form order and stamps the venue on each climb', function () {
    var f = climbSessionFields({ climbs: [l6, v3], difficulty: 2, notes: 'n', location: ' Flashpoint ', date: '2026-09-28' })
    expect(f.climbs.map(function (c) { return c.grade })).toEqual(['V3', '6a'])
    expect(f.climbs.every(function (c) { return c.location === 'Flashpoint' })).toBe(true)
    expect(f.location).toBe('Flashpoint')
    expect(f.discipline).toBe(null)
    expect(f.difficulty).toBe(2)
  })

  it('keeps the feel empty until one is picked, and a blank venue as null', function () {
    var f = climbSessionFields({ climbs: [v3], difficulty: null, notes: '', location: '  ', date: '2026-09-28' })
    expect(f.difficulty).toBe(null)
    expect(f.location).toBe(null)
    expect(f.discipline).toBe('boulder')
    expect(f.climbs[0].location).toBe(null)
  })

  it('carries the registry venue id with the name, and never without one', function () {
    var f = climbSessionFields({ climbs: [v3], difficulty: 1, notes: '', location: 'Flashpoint', venueId: 'v2', date: '2026-09-28' })
    expect(f.venueId).toBe('v2')
    expect(climbSessionFields({ climbs: [v3], difficulty: 1, notes: '', location: 'Typed', date: '2026-09-28' }).venueId).toBe(null)
    expect(climbSessionFields({ climbs: [v3], difficulty: 1, notes: '', location: '', venueId: 'v2', date: '2026-09-28' }).venueId).toBe(null)
  })

  it('does not change the form climbs', function () {
    var climbs = [v3]
    climbSessionFields({ climbs: climbs, difficulty: 1, notes: '', location: 'X', date: '2026-09-28' })
    expect(climbs[0].location).toBeUndefined()
  })
})

describe('isOpenClimbSession', function () {
  it('is true only for a climb session with endedAt exactly null, not a comp', function () {
    expect(isOpenClimbSession({ type: 'climb', endedAt: null, comp: null })).toBe(true)
    expect(isOpenClimbSession({ type: 'climb', comp: null })).toBe(false)
    expect(isOpenClimbSession({ type: 'climb', endedAt: '2026-09-28T10:00:00.000Z' })).toBe(false)
    expect(isOpenClimbSession({ type: 'climb', endedAt: null, comp: { code: 'CP-ABCDE' } })).toBe(false)
    expect(isOpenClimbSession({ type: 'hangboard', endedAt: null })).toBe(false)
    expect(isOpenClimbSession(null)).toBe(false)
  })
})

// The new climb logger opens on the discipline climbed last time (2026-10-11).
describe('lastClimbDiscipline', () => {
  const climb = (date, discipline, climbs) => ({ type: 'climb', date, discipline, climbs: climbs || [{ discipline: discipline, grade: 'V2', outcome: 'sent' }] })

  it('is the discipline of the most recent climb session with climbs', () => {
    const sessions = [climb('2026-10-01', 'boulder'), climb('2026-10-09', 'lead'), climb('2026-10-05', 'boulder')]
    expect(lastClimbDiscipline(sessions)).toBe('lead')
  })

  it('ignores other session types and climb sessions with no climbs', () => {
    const sessions = [{ type: 'gym', date: '2026-10-10' }, climb('2026-10-10', 'toprope', []), climb('2026-10-02', 'boulder')]
    expect(lastClimbDiscipline(sessions)).toBe('boulder')
  })

  it('falls back to the first climb when the session has no discipline', () => {
    expect(lastClimbDiscipline([climb('2026-10-02', null, [{ discipline: 'lead', grade: '6a', outcome: 'sent' }])])).toBe('lead')
  })

  it('is null with nothing to go on', () => {
    expect(lastClimbDiscipline([])).toBe(null)
    expect(lastClimbDiscipline([climb('2026-10-02', null, [{ discipline: 'boulder', grade: 'V2', outcome: 'sent' }])], ['toprope', 'lead'])).toBe(null)
    expect(lastClimbDiscipline(null)).toBe(null)
  })
})

describe('open gym sessions (BTL-B154)', function () {
  function gym(id, extra) {
    return Object.assign({ id: id, type: 'gym', date: '2026-10-13', exercises: [], updatedAt: '2026-10-13T10:00:00Z' }, extra)
  }

  it('is open only while endedAt is exactly null', function () {
    expect(isOpenGymSession(gym('a', { endedAt: null }))).toBe(true)
    expect(isOpenGymSession(gym('b', { endedAt: '2026-10-13T11:00:00Z' }))).toBe(false)
    expect(isOpenGymSession(gym('c'))).toBe(false)   // logged before save-as-you-go: never open
    expect(isOpenGymSession({ type: 'climb', endedAt: null })).toBe(false)
  })

  it('isOpenSession covers both kinds, never a comp session', function () {
    expect(isOpenSession(gym('a', { endedAt: null }))).toBe(true)
    expect(isOpenSession({ type: 'climb', endedAt: null })).toBe(true)
    expect(isOpenSession({ type: 'climb', endedAt: null, comp: {} })).toBe(false)
    expect(isOpenSession({ type: 'cardio', endedAt: null })).toBe(false)
  })

  it('offers the most recently changed open gym session, and none when all are finished', function () {
    var older = gym('old', { endedAt: null, updatedAt: '2026-10-12T10:00:00Z' })
    var newer = gym('new', { endedAt: null, updatedAt: '2026-10-13T10:00:00Z' })
    var done  = gym('done', { endedAt: '2026-10-13T12:00:00Z', updatedAt: '2026-10-13T12:00:00Z' })
    expect(openGymSession([older, newer, done]).id).toBe('new')
    expect(openGymSession([done])).toBe(null)
    expect(openClimbSession([newer])).toBe(null)
  })

  it('names a session by its routine, else its first exercise', function () {
    expect(gymSessionName(gym('a', { routineName: 'Push Day' }))).toBe('Push Day')
    expect(gymSessionName(gym('b', { exercises: [{ name: 'Pull-ups', sets: [] }] }))).toBe('Pull-ups')
  })

  it('says how far a routine has got, and the set count for anything else', function () {
    var routine = gym('r', { routineId: 'r1', exercises: [{ done: true, sets: [{}] }, { done: false, sets: [{}] }, { done: false, sets: [{}] }] })
    expect(gymProgressLine(routine)).toBe('1 of 3 done')
    var single = gym('s', { exercises: [{ done: true, sets: [{}, {}, {}] }] })
    expect(gymProgressLine(single)).toBe('3 sets')
  })

  it('is offered in Train blue', function () {
    expect(sessionAccent(gym('a'))).toBe('#4f7ef8')
    expect(sessionAccent({ type: 'climb', climbs: [{ discipline: 'boulder' }] })).toBe('#c0622a')
  })
})

describe('gymExercises', function () {
  var cards = [
    { exerciseId: 'e1', name: 'Bench', trackingType: 'reps', sets: [{ reps: 8, weight: 20 }], done: false },
    { exerciseId: 'e2', name: 'Plank', trackingType: 'time', sets: [{ reps: 30, weight: 0 }], done: false },
  ]

  it('writes a routine\'s ticks as they stand while it is open', function () {
    var ex = gymExercises(cards, true, false)
    expect(ex.map(function (e) { return e.done })).toEqual([false, false])
    expect(ex[0].sets).toEqual([{ reps: 8, weight: 20, rir: null, done: true }])
  })

  it('on finishing, nothing ticked means all done; one tick means the ticks count', function () {
    expect(gymExercises(cards, true, true).map(function (e) { return e.done })).toEqual([true, true])
    var oneTicked = [Object.assign({}, cards[0], { done: true }), cards[1]]
    expect(gymExercises(oneTicked, true, true).map(function (e) { return e.done })).toEqual([true, false])
  })

  it('anything that is not a routine is always done', function () {
    expect(gymExercises(cards, false, false).map(function (e) { return e.done })).toEqual([true, true])
  })
})

describe('finishPatch', function () {
  var at = '2026-10-13T12:00:00Z'

  it('stamps endedAt on a climb session and nothing else', function () {
    expect(finishPatch({ type: 'climb', climbs: [] }, at)).toEqual({ endedAt: at })
  })

  it('reads an unticked routine as all done, the same as Done would', function () {
    var s = { type: 'gym', routineId: 'r1', exercises: [{ name: 'A', done: false }, { name: 'B', done: false }] }
    var p = finishPatch(s, at)
    expect(p.endedAt).toBe(at)
    expect(p.exercises.map(function (e) { return e.done })).toEqual([true, true])
  })

  it('leaves a routine with ticks as it is', function () {
    var s = { type: 'gym', routineId: 'r1', exercises: [{ name: 'A', done: true }, { name: 'B', done: false }] }
    expect(finishPatch(s, at)).toEqual({ endedAt: at })
  })
})
