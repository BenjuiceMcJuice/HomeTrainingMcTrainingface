import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import {
  getCurrentValue, getCurrentValueDetail, currentReading,
  calcGoalProgress, GRADE_WINDOW_DAYS, goalMet, goalEvidence, goalKind, goalKindLabel,
  describeAchievedBy, buildPublicProfileWithBase, impliedGradeTarget, RECENT_WINDOW_DAYS,
  PUBLIC_PROFILE_VERSION, completedGoalPrompts, nextGoalAfter,
  lastClimbedOn, daysSinceDate, describeDaysAgo,
} from '../goals'

const TODAY = '2026-09-11'

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(new Date(TODAY + 'T12:00:00'))
})
afterEach(() => { vi.useRealTimers() })

const ago = (n) => new Date(new Date(TODAY + 'T00:00:00') - n * 86400000).toISOString().slice(0, 10)

/** 4 attempts, 3 sent — consistent at `grade` on the app's own rule. */
const consistentSession = (daysAgo, grade, discipline = 'boulder') => ({
  date: ago(daysAgo), type: 'climb',
  climbs: [
    { grade, discipline, outcome: 'sent' },
    { grade, discipline, outcome: 'sent' },
    { grade, discipline, outcome: 'sent' },
    { grade, discipline, outcome: 'failed' },
  ],
})

/** A run of weekly sessions at one grade — a window is only read once it holds
 *  at least MIN_WINDOW_SESSIONS of them. */
const era = (startDaysAgo, weeks, grade, discipline = 'boulder') =>
  Array.from({ length: weeks }, (_, i) => consistentSession(startDaysAgo - i * 7, grade, discipline))

// Ben's call on spec Q2, 2026-09-13: "I was most happy when I did my first 7a,
// not when I became more consistent." Two kinds of grade goal, send by default.
describe('goalKind — send unless it says otherwise', () => {
  it('reads a grade goal with no kind as send', () => {
    expect(goalKind({ type: 'rope_grade', target: '6c' })).toBe('send')
  })

  it('keeps an explicit become', () => {
    expect(goalKind({ type: 'rope_grade', target: '6c', kind: 'become' })).toBe('become')
  })

  it('is null for a goal that is not about a grade', () => {
    expect(goalKind({ type: 'weight', target: 75, kind: 'become' })).toBe(null)
  })

  it('says the goal in words', () => {
    expect(goalKindLabel({ type: 'rope_grade', target: '6c' })).toBe('Send 6c')
    expect(goalKindLabel({ type: 'boulder_grade', target: 'V5', kind: 'become' })).toBe('Own V5')
    expect(goalKindLabel({ type: 'weight', target: 75 })).toBe(null)
  })
})

describe('goalMet — a send goal ticks off on one send', () => {
  const setAgo = (n) => ago(n) + 'T09:00:00.000Z'
  const one = (daysAgo, grade, outcome = 'sent', discipline = 'boulder') => ({
    date: ago(daysAgo), type: 'climb', climbs: [{ grade, discipline, outcome }],
  })
  const goal = { type: 'boulder_grade', target: 'V5', createdAt: setAgo(30) }

  it('is met by a single send at the grade since the goal was set', () => {
    expect(goalMet(goal, [one(10, 'V5')], [], TODAY)).toBe(true)
  })

  it('counts a flash, and a harder grade', () => {
    expect(goalMet(goal, [one(10, 'V5', 'flashed')], [], TODAY)).toBe(true)
    expect(goalMet(goal, [one(10, 'V6')], [], TODAY)).toBe(true)
  })

  it('does not count a repeat — a problem already sent is not new evidence (BTL-B126)', () => {
    expect(goalMet(goal, [one(10, 'V5', 'repeat')], [], TODAY)).toBe(false)
  })

  it('does not count an attempt, or an easier grade', () => {
    expect(goalMet(goal, [one(10, 'V5', 'failed')], [], TODAY)).toBe(false)
    expect(goalMet(goal, [one(10, 'V4')], [], TODAY)).toBe(false)
  })

  // Ben, 2026-09-13: he set "send a 6a" against a 6a sent the week before, and
  // the app scored it 2/5 and never said it was done. A send inside the window
  // is a send, whenever the goal was written down.
  it('counts a send from before the goal was set, inside the window', () => {
    expect(goalMet(goal, [one(40, 'V5')], [], TODAY)).toBe(true)
  })

  it('does not count a send outside the pyramid window', () => {
    expect(goalMet(goal, [one(GRADE_WINDOW_DAYS + 1, 'V5')], [], TODAY)).toBe(false)
  })

  it('keeps rope goals on the rope disciplines', () => {
    const rope = { type: 'rope_grade', target: '6c', createdAt: setAgo(30) }
    expect(goalMet(rope, [one(10, '6c', 'sent', 'boulder')], [], TODAY)).toBe(false)
    expect(goalMet(rope, [one(10, '6c', 'sent', 'lead')], [], TODAY)).toBe(true)
  })

  it('records the earliest qualifying send as the evidence', () => {
    const ev = goalEvidence(goal, [one(10, 'V6'), one(25, 'V5')], [], TODAY)
    expect(ev.met).toBe(true)
    expect(ev.by).toEqual({ how: 'send', grade: 'V5', date: ago(25) })
  })

  it('has no evidence when not met', () => {
    expect(goalEvidence(goal, [one(10, 'V4')], [], TODAY)).toEqual({ met: false, by: null })
  })
})

// Q3, 2026-09-13: friends see Base — the same reading as the Dashboard.
describe('buildPublicProfileWithBase — friends see what you see', () => {
  it('publishes the base, and the level from it', () => {
    const p = buildPublicProfileWithBase(era(40, 4, 'V4'), { name: 'Ben' })
    expect(p.boulderLevel.base).toBe('V4')
    expect(p.boulderLevel.level).toBe('Advanced')
    expect(p.boulderLevel.project).toBe('V4')
  })

  it('publishes a null base rather than a career high', () => {
    // One V6 send, no base: the level is null, not "Expert".
    const one = [{ date: ago(5), type: 'climb', climbs: [{ grade: 'V6', discipline: 'boulder', outcome: 'flashed' }] }]
    const p = buildPublicProfileWithBase(one, null)
    expect(p.boulderLevel.base).toBe(null)
    expect(p.boulderLevel.level).toBe(null)
    expect(p.boulderLevel.project).toBe('V6')
    expect(p.boulderLevel.flash).toBe('V6')
  })

  it('keeps the shape older builds read', () => {
    const p = buildPublicProfileWithBase(era(40, 4, 'V4'), null)
    expect(p.boulderLevel).toHaveProperty('consistent')
    expect(p).toHaveProperty('ropeLevel')
    expect(p).toHaveProperty('streak')
  })

  it('stamps the shape version, so a device can tell when to republish', () => {
    const p = buildPublicProfileWithBase([], null)
    expect(p.profileVersion).toBe(PUBLIC_PROFILE_VERSION)
    expect(PUBLIC_PROFILE_VERSION).toBe(4)
  })

  // 2026-09-18: the pyramid itself, drawn from the same reading the Dashboard
  // draws with no goal set, and the basis line under it.
  it('publishes the pyramid for the next rung up, with its basis', () => {
    const p = buildPublicProfileWithBase(era(40, 4, 'V4'), null)
    const pyr = p.boulderLevel.pyramid
    expect(pyr.target).toBe('V5')
    expect(pyr.windowDays).toBe(GRADE_WINDOW_DAYS)
    expect(pyr.sessionCount).toBe(4)
    expect(pyr.basis).toBe('4 sessions in 180 days')
    expect(pyr.tiers.length).toBeGreaterThan(0)
    // The 1·2·4·8 shape counts down from the target, so V4 is the "2" row —
    // met, with `have` capped at what the row needs.
    const v4 = pyr.tiers.find(t => t.grade === 'V4')
    expect(v4).toEqual({ grade: 'V4', need: 2, have: 2, met: true, own: 12 })
    const v5 = pyr.tiers.find(t => t.grade === 'V5')
    expect(v5).toEqual({ grade: 'V5', need: 1, have: 0, met: false, own: 0 })
    // Only what the chart draws — nothing the reader has to compute. `own` is
    // the sends at the grade itself, which is what marks a row as owned.
    expect(Object.keys(pyr.tiers[0]).sort()).toEqual(['grade', 'have', 'met', 'need', 'own'])
  })

  it('publishes attempts, sends and flashes per grade over the window', () => {
    const p = buildPublicProfileWithBase(era(40, 4, 'V4'), null)
    expect(p.boulderLevel.grades).toEqual({ V4: { attempts: 16, sends: 12, flashes: 0 } })
  })

  it('keeps the all-time best when the window best is lower', () => {
    // A V6 sent a year ago, out of the window; V4 in it.
    const old = [{ date: ago(400), type: 'climb', climbs: [{ grade: 'V6', discipline: 'boulder', outcome: 'sent' }] }]
    const p = buildPublicProfileWithBase(era(40, 4, 'V4').concat(old), null)
    expect(p.boulderLevel.project).toBe('V4')
    expect(p.boulderLevel.allTimeBest).toBe('V6')
    expect(p.boulderLevel.grades).not.toHaveProperty('V6')
  })

  // The competitive board: plain counts over 30 days, and when they last climbed.
  it('publishes the last 30 days as counts, and the last climb date', () => {
    // era(40, 4): sessions 40, 33, 26 and 19 days ago — two inside 30 days.
    const p = buildPublicProfileWithBase(era(40, 4, 'V4'), null)
    expect(p.boulderLevel.recent).toEqual({
      windowDays: RECENT_WINDOW_DAYS, hardestSend: 'V4', sends: 6, flashes: 0, sessions: 2,
    })
    expect(p.boulderLevel.lastClimbedAt).toBe(ago(19))
    expect(RECENT_WINDOW_DAYS).toBe(30)
  })

  it('reads the recent window per discipline', () => {
    const rope = [{ date: ago(3), type: 'climb', climbs: [{ grade: '6b', discipline: 'lead', outcome: 'flashed' }] }]
    const p = buildPublicProfileWithBase(era(40, 4, 'V4').concat(rope), null)
    expect(p.ropeLevel.recent).toEqual({ windowDays: 30, hardestSend: '6b', sends: 1, flashes: 1, sessions: 1 })
    expect(p.ropeLevel.lastClimbedAt).toBe(ago(3))
    expect(p.boulderLevel.lastClimbedAt).toBe(ago(19))
  })

  it('publishes an empty pyramid, not none, when the window is empty', () => {
    const old = [{ date: ago(400), type: 'climb', climbs: [{ grade: 'V6', discipline: 'boulder', outcome: 'sent' }] }]
    const p = buildPublicProfileWithBase(old, null)
    expect(p.boulderLevel.pyramid.target).toBe(null)
    expect(p.boulderLevel.pyramid.tiers).toEqual([])
    expect(p.boulderLevel.pyramid.basis).toBe('nothing logged in 180 days')
    expect(p.boulderLevel.allTimeBest).toBe('V6')
    expect(p.boulderLevel.recent).toEqual({ windowDays: 30, hardestSend: null, sends: 0, flashes: 0, sessions: 0 })
    expect(p.boulderLevel.lastClimbedAt).toBe(ago(400))
  })
})

describe('impliedGradeTarget — the rung above where you are', () => {
  it('is one above the base', () => {
    expect(impliedGradeTarget('boulder_grade', { base: 'V4', project: 'V6' })).toBe('V5')
  })
  it('is one above the project when there is no base', () => {
    expect(impliedGradeTarget('rope_grade', { base: null, project: '6b' })).toBe('6b+')
  })
  it('is null with nothing to climb from, or off the top of the ladder', () => {
    expect(impliedGradeTarget('boulder_grade', { base: null, project: null })).toBe(null)
    expect(impliedGradeTarget('boulder_grade', null)).toBe(null)
    expect(impliedGradeTarget('boulder_grade', { base: 'V17', project: 'V17' })).toBe(null)
    expect(impliedGradeTarget('weight', { base: 'V4' })).toBe(null)
  })
})

describe('completedGoalPrompts — an achieved goal keeps its slot until the next one is set', () => {
  const done = (type, target, achievedDate, extra) => Object.assign(
    { id: type + target, type, target, achieved: true, achievedDate, createdAt: '2026-06-01T10:00:00.000Z' }, extra)
  const open = (type, target) => ({ id: type + target + 'open', type, target, achieved: false })

  it('holds the slot for a type with an achieved goal and no active one', () => {
    const rope = done('rope_grade', '6c', '2026-09-18')
    expect(completedGoalPrompts([rope])).toEqual([rope])
  })
  it('leaves the moment a goal of that type is set', () => {
    expect(completedGoalPrompts([done('rope_grade', '6c', '2026-09-18'), open('rope_grade', '7a')])).toEqual([])
  })
  it('an active goal of another type does not clear it', () => {
    const rope = done('rope_grade', '6c', '2026-09-18')
    expect(completedGoalPrompts([rope, open('boulder_grade', 'V5')])).toEqual([rope])
  })
  it('only the latest of a type speaks, newest type first', () => {
    const old6b = done('rope_grade', '6b', '2026-07-01')
    const new6c = done('rope_grade', '6c', '2026-09-18')
    const v3    = done('boulder_grade', 'V3', '2026-08-10')
    expect(completedGoalPrompts([old6b, v3, new6c])).toEqual([new6c, v3])
  })
  it('two achieved on one day fall back to when they were set', () => {
    const first  = done('rope_grade', '6b', '2026-09-18', { createdAt: '2026-05-01T00:00:00.000Z' })
    const second = done('rope_grade', '6c', '2026-09-18', { createdAt: '2026-08-01T00:00:00.000Z' })
    expect(completedGoalPrompts([second, first])).toEqual([second])
  })
  it('is empty with no goals at all', () => {
    expect(completedGoalPrompts([])).toEqual([])
    expect(completedGoalPrompts(undefined)).toEqual([])
  })
})

describe('nextGoalAfter — the sheet opens one rung up', () => {
  it('keeps the type and kind and climbs one grade', () => {
    expect(nextGoalAfter({ type: 'rope_grade', target: '6c', kind: 'send' })).toEqual({ type: 'rope_grade', kind: 'send', target: '6c+' })
    expect(nextGoalAfter({ type: 'boulder_grade', target: 'V3', kind: 'become' })).toEqual({ type: 'boulder_grade', kind: 'become', target: 'V4' })
  })
  it('a missing kind reads as send', () => {
    expect(nextGoalAfter({ type: 'boulder_grade', target: 'V5' }).kind).toBe('send')
  })
  it('leaves the target empty off the top of the ladder', () => {
    expect(nextGoalAfter({ type: 'boulder_grade', target: 'V17' }).target).toBe('')
  })
  it('weight and cardio keep the type and no target', () => {
    expect(nextGoalAfter({ type: 'weight', target: 85, unit: 'kg' })).toEqual({ type: 'weight', kind: null, target: '' })
    expect(nextGoalAfter({ type: 'run', target: 10 })).toEqual({ type: 'run', kind: null, target: '' })
  })
})

describe('describeAchievedBy — what achieved it, in words', () => {
  it('names the send and its date', () => {
    const g = { type: 'boulder_grade', target: 'V5', achievedBy: { how: 'send', grade: 'V5', date: '2026-09-03' } }
    expect(describeAchievedBy(g)).toBe('Sent V5 on 3 Sept')
  })

  it('names the base', () => {
    const g = { type: 'rope_grade', target: '6a', kind: 'become', achievedBy: { how: 'base', grade: '6a', date: TODAY } }
    expect(describeAchievedBy(g)).toBe('Base reached 6a')
  })

  it('names the value with its unit', () => {
    const g = { type: 'weight', target: 75, unit: 'kg', achievedBy: { how: 'value', value: 74.8, date: TODAY } }
    expect(describeAchievedBy(g)).toBe('Reached 74.8 kg')
  })

  it('is null for a goal achieved before this was recorded', () => {
    expect(describeAchievedBy({ type: 'weight', target: 75, achieved: true })).toBe(null)
  })
})

describe('goalMet — a become goal waits for the base', () => {
  const goal = { type: 'boulder_grade', target: 'V5', kind: 'become', createdAt: ago(100) + 'T09:00:00.000Z' }

  it('is not met by one send at the grade', () => {
    const sessions = [{ date: ago(5), type: 'climb', climbs: [{ grade: 'V5', discipline: 'boulder', outcome: 'sent' }] }]
    expect(goalMet(goal, sessions, [], TODAY)).toBe(false)
  })

  it('is met once the base reaches the grade', () => {
    // Three sessions of three V5 sends: nine credited, past the widest row.
    expect(goalMet(goal, era(40, 3, 'V5'), [], TODAY)).toBe(true)
  })

  it('records the base as the evidence, dated today', () => {
    const ev = goalEvidence(goal, era(40, 3, 'V5'), [], TODAY)
    expect(ev.by).toEqual({ how: 'base', grade: 'V5', date: TODAY })
  })
})

describe('goalMet — weight and cardio are unchanged', () => {
  it('reads a weight loss goal as met at or below the target', () => {
    const goal = { type: 'weight', target: 75, startValue: 80 }
    expect(goalMet(goal, [], [{ date: ago(1), weight: 74.8 }], TODAY)).toBe(true)
    expect(goalMet(goal, [], [{ date: ago(1), weight: 76 }], TODAY)).toBe(false)
  })

  // What the goal sheet asks before Save (2026-10-11): a candidate whose
  // startValue is today's reading. A run target at or under the best run, or a
  // weight target equal to today's weight, would otherwise auto-achieve on the
  // first render after Save — the refusal used to run for grade goals only.
  it('a run target at or under the best run is met before the goal exists', () => {
    const run = { date: ago(3), type: 'cardio', cardioActivity: 'run', cardioQuantity: 10, cardioUnit: 'km' }
    expect(goalEvidence({ type: 'run', target: 10, startValue: 10 }, [run], [], TODAY).met).toBe(true)
    expect(goalEvidence({ type: 'run', target: 8,  startValue: 10 }, [run], [], TODAY).met).toBe(true)
    expect(goalEvidence({ type: 'run', target: 12, startValue: 10 }, [run], [], TODAY).met).toBe(false)
  })

  it('a weight target equal to today\'s weight is met before the goal exists', () => {
    const log = [{ date: ago(1), weight: 75 }]
    expect(goalEvidence({ type: 'weight', target: 75, startValue: 75 }, [], log, TODAY).met).toBe(true)
    expect(goalEvidence({ type: 'weight', target: 73, startValue: 75 }, [], log, TODAY).met).toBe(false)
    expect(goalEvidence({ type: 'weight', target: 77, startValue: 75 }, [], log, TODAY).met).toBe(false)
  })
})

// Ben's call on spec Q1, 2026-09-12: "Currently" is the grade you own.
//
// A base needs the widest tier of the pyramid filled — 8 credited sends at the
// grade, capped at 2 per session — so it takes four separate sessions and cannot
// be bought with one good evening. These tests exist mostly to pin the two ways
// it is allowed to read low: an absent base stays absent, and a hard single send
// does not lift it.
describe('getCurrentValueDetail — a grade goal reads the base grade', () => {
  it('reports the grade the log actually owns', () => {
    // 4 sessions x 2 credited = the 8 the widest tier asks for.
    const d = getCurrentValueDetail('boulder_grade', era(40, 4, 'V4'), [])
    expect(d.value).toBe('V4')
    expect(d.basis).toBe('base')
  })

  it('will not call a grade owned while the widest row is short', () => {
    // Two sessions of 3 sends is 6 credited, two short of the 8 the widest tier
    // wants. (Was three sessions before the per-session cap was removed on
    // 2026-09-13 — each session now credits all 3 rather than 2.)
    const d = getCurrentValueDetail('boulder_grade', era(40, 2, 'V4'), [])
    expect(d.value).toBe(null)
    expect(d.basis).toBe(null)
  })

  it('a single hard send is a project, never a base', () => {
    const sessions = era(40, 4, 'V4').concat([{
      date: ago(10), type: 'climb',
      climbs: [{ grade: 'V6', discipline: 'boulder', outcome: 'sent' }],
    }])
    const d = getCurrentValueDetail('boulder_grade', sessions, [])
    expect(d.value).toBe('V4')
    expect(d.reading.project).toBe('V6')
  })

  it('says nothing rather than falling back to a career high', () => {
    // The old reading answered V6 here, labelled "(all time)". A base is a
    // statement about the window or it is not a statement.
    const d = getCurrentValueDetail('boulder_grade', era(400, 8, 'V6'), [])
    expect(d.value).toBe(null)
    expect(d.basis).toBe(null)
  })

  it('measures over the pyramid window, not the old 90 days', () => {
    expect(GRADE_WINDOW_DAYS).toBe(180)
    const inside = era(150, 4, 'V4')
    expect(getCurrentValueDetail('boulder_grade', inside, []).value).toBe('V4')
  })

  it('keeps rope goals on the rope disciplines', () => {
    const sessions = era(30, 4, 'V5', 'boulder').concat(era(30, 4, '6c', 'lead'))
    expect(getCurrentValueDetail('rope_grade', sessions, []).value).toBe('6c')
    expect(getCurrentValueDetail('boulder_grade', sessions, []).value).toBe('V5')
  })
})

describe('currentReading — the one reader', () => {
  it('returns all three readings so a caller can show context', () => {
    const sessions = era(40, 4, 'V4').concat([{
      date: ago(10), type: 'climb',
      climbs: [
        { grade: 'V6', discipline: 'boulder', outcome: 'sent' },
        { grade: 'V5', discipline: 'boulder', outcome: 'failed' },
        { grade: 'V5', discipline: 'boulder', outcome: 'failed' },
        { grade: 'V5', discipline: 'boulder', outcome: 'failed' },
      ],
    }])
    const r = currentReading('boulder_grade', sessions)
    expect(r.base).toBe('V4')
    expect(r.working).toBe('V5')
    expect(r.project).toBe('V6')
    expect(r.windowDays).toBe(GRADE_WINDOW_DAYS)
  })

  it('is null for a goal type with no pyramid', () => {
    expect(currentReading('weight', [])).toBe(null)
  })
})

// A distance goal is in km; `cardioQuantity` is a bare number in whatever unit
// the logger was set to, and the defaults are miles for run/cycle and lengths
// for swim. These are the readings that used to come out wrong (BTL-B28).
describe('getCurrentValueDetail — cardio goals normalise the unit', () => {
  const cardio = (act, qty, unit, extra) => Object.assign({
    date: ago(3), type: 'cardio', cardioActivity: act, cardioQuantity: qty, cardioUnit: unit,
  }, extra || {})

  it('reads miles as miles, not as km', () => {
    // 6 miles = 9.66 km. Used to read 6.
    const d = getCurrentValueDetail('run', [cardio('run', 6, 'miles')], [])
    expect(d.value).toBeCloseTo(9.66, 1)
    expect(d.basis).toBe('all')
  })

  it('reads a swim in metres as metres', () => {
    // Used to read 1500 "km" and auto-achieve any sane goal.
    expect(getCurrentValueDetail('swim', [cardio('swim', 1500, 'm')], []).value).toBe(1.5)
  })

  it('reads lengths through the pool length', () => {
    const d = getCurrentValueDetail('swim',
      [cardio('swim', 40, 'lengths', { cardioPoolLength: 25 })], [])
    expect(d.value).toBe(1)
  })

  it('takes the longest distance, not the biggest number', () => {
    // 5 km beats 2 miles (3.2 km) even though 5 < ... well, 5 > 2 here, so use
    // the case that actually used to break: 1500 m vs 5 km.
    const sessions = [cardio('swim', 1500, 'm'), cardio('swim', 5, 'km')]
    expect(getCurrentValueDetail('swim', sessions, []).value).toBe(5)
  })

  it('ignores a session whose distance cannot be known', () => {
    // Lengths with no pool length: how far that was is genuinely unknown.
    const d = getCurrentValueDetail('swim', [cardio('swim', 40, 'lengths')], [])
    expect(d.value).toBe(null)
    expect(d.basis).toBe(null)
  })

  it('keeps activities apart', () => {
    const sessions = [cardio('run', 10, 'km'), cardio('cycle', 40, 'km')]
    expect(getCurrentValueDetail('run', sessions, []).value).toBe(10)
    expect(getCurrentValueDetail('cycle', sessions, []).value).toBe(40)
  })

  it('progress against a km goal is measured in km', () => {
    const goal = { type: 'run', startValue: 0, target: 10, unit: 'km' }
    const v = getCurrentValueDetail('run', [cardio('run', 6, 'miles')], []).value
    expect(Math.round(calcGoalProgress(goal, v) * 100)).toBe(97)
  })
})

describe('getCurrentValueDetail — everything else is unchanged', () => {
  it('takes the latest weigh-in', () => {
    const log = [{ date: ago(30), weight: 95 }, { date: ago(1), weight: 93.25 }]
    expect(getCurrentValue('weight', [], log)).toBe(93.25)
    expect(getCurrentValueDetail('weight', [], log).basis).toBe('all')
  })

  it('takes the best cardio distance, whenever it happened', () => {
    // `cardioUnit` shipped in the same commit as `cardioQuantity` (8e2a056,
    // 2026-05-22), so no real session carries one without the other. This
    // fixture used to omit it, which only passed because the reading ignored
    // the unit — the defect fixed in BTL-B28.
    const sessions = [
      { date: ago(300), type: 'cardio', cardioActivity: 'run', cardioQuantity: 12, cardioUnit: 'km' },
      { date: ago(3),   type: 'cardio', cardioActivity: 'run', cardioQuantity: 5,  cardioUnit: 'km' },
    ]
    expect(getCurrentValue('run', sessions, [])).toBe(12)
  })

  it('reports null, not a basis, when there is nothing to report', () => {
    expect(getCurrentValueDetail('weight', [], []).value).toBe(null)
    expect(getCurrentValueDetail('run', [], []).basis).toBe(null)
    expect(getCurrentValueDetail('nonsense', [], []).value).toBe(null)
  })
})

describe('calcGoalProgress', () => {
  it('measures a grade goal from its own baseline', () => {
    const goal = { type: 'boulder_grade', startValue: 'V3', target: 'V6' }
    expect(calcGoalProgress(goal, 'V3')).toBe(0)
    expect(calcGoalProgress(goal, 'V4')).toBeCloseTo(1 / 3, 5)
    expect(calcGoalProgress(goal, 'V7')).toBe(1)
  })

  it('inverts for weight loss', () => {
    const goal = { type: 'weight', startValue: 100, target: 90 }
    expect(calcGoalProgress(goal, 95)).toBeCloseTo(0.5, 5)
    expect(calcGoalProgress(goal, 88)).toBe(1)
  })

  it('is zero with nothing to measure', () => {
    expect(calcGoalProgress({ type: 'boulder_grade', startValue: 'V3', target: 'V6' }, null)).toBe(0)
  })
})

describe('last climbed — per discipline, in whole days', () => {
  const log = [
    { date: '2026-09-01', type: 'climb', climbs: [{ grade: 'V4', discipline: 'boulder', outcome: 'sent' }] },
    { date: '2026-09-08', type: 'climb', climbs: [{ grade: '6b', discipline: 'toprope', outcome: 'sent' }] },
    { date: '2026-09-10', type: 'gym' },
  ]

  it('reads each discipline on its own; rope is lead and top rope', () => {
    expect(lastClimbedOn('boulder_grade', log)).toBe('2026-09-01')
    expect(lastClimbedOn('rope_grade', log)).toBe('2026-09-08')
    expect(lastClimbedOn('boulder_grade', [])).toBe(null)
  })

  it('counts calendar days, never negative', () => {
    expect(daysSinceDate('2026-09-01', '2026-09-11')).toBe(10)
    expect(daysSinceDate('2026-09-11', '2026-09-11')).toBe(0)
    expect(daysSinceDate('2026-09-12', '2026-09-11')).toBe(0)
    expect(daysSinceDate('2026-03-28', '2026-03-30')).toBe(2) // across the clocks going forward
    expect(daysSinceDate(null)).toBe(null)
  })

  it('says it short', () => {
    expect(describeDaysAgo(0)).toBe('today')
    expect(describeDaysAgo(1)).toBe('yesterday')
    expect(describeDaysAgo(12)).toBe('12d ago')
    expect(describeDaysAgo(null)).toBe(null)
  })
})
