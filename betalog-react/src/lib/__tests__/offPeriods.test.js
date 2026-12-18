import { describe, it, expect } from 'vitest'
import { OFF_KINDS, offKindLabel, isOngoing, periodsSince, periodDays, describePeriod, periodProblem, shortDate } from '../offPeriods'

const T = '2026-12-18'
const ill   = { id: 'a', kind: 'ill', start: '2026-11-12', end: '2026-12-10', note: 'a cold' }
const ankle = { id: 'b', kind: 'injured', start: '2026-12-15', end: null, note: null }
const old   = { id: 'c', kind: 'away', start: '2025-07-01', end: '2025-07-14', note: null }

describe('off periods', () => {
  it('has the four kinds the form offers', () => {
    expect(OFF_KINDS.map(k => k.key)).toEqual(['ill', 'injured', 'away', 'deload'])
    expect(offKindLabel('deload')).toBe('Deload')
  })

  it('knows an open or not-yet-ended period is ongoing', () => {
    expect(isOngoing(ankle, T)).toBe(true)
    expect(isOngoing(ill, T)).toBe(false)
    expect(isOngoing({ kind: 'away', start: '2026-12-17', end: '2026-12-20' }, T)).toBe(true)
  })

  it('keeps periods touching the window and open ones, newest first', () => {
    expect(periodsSince([old, ill, ankle], '2026-06-21').map(p => p.id)).toEqual(['b', 'a'])
  })

  it('counts days inclusively, an open period to today', () => {
    expect(periodDays(ill, T)).toBe(29)
    expect(periodDays(ankle, T)).toBe(4)
  })

  it('describes a period in a line', () => {
    expect(describePeriod(ill, T)).toBe('Ill 12 Nov – 10 Dec · 29 days')
    expect(describePeriod(ankle, T)).toBe('Injured since 15 Dec · ongoing')
    expect(shortDate('2026-01-05')).toBe('5 Jan')
  })

  it('refuses a period with no kind, no start, or an end before the start', () => {
    expect(periodProblem({ start: T })).toMatch(/kind/)
    expect(periodProblem({ kind: 'ill' })).toMatch(/start/)
    expect(periodProblem({ kind: 'ill', start: T, end: '2026-12-01' })).toMatch(/before the start/)
    expect(periodProblem({ kind: 'ill', start: '2026-12-01', end: null })).toBeNull()
  })
})
