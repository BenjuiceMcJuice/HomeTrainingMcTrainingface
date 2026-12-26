import { describe, it, expect } from 'vitest'
import {
  OFF_KINDS, offKindLabel, isOngoing, periodsSince, periodDays, describePeriod, periodProblem, shortDate,
  isLocalKind, cleanDetail, periodNote, detailLabels, splitLocalNotes, hasLocalNotes, pruneDetails, splitForm, periodsOn, periodTitle, periodLength,
} from '../offPeriods'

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

describe('illness detail, kept on the device', () => {
  const flu = { what: 'flu', hit: 'stopped', note: null }

  it('keeps the note of Ill and Injured periods on the device, not Away or Deload', () => {
    expect(['ill', 'injured', 'away', 'deload'].map(isLocalKind)).toEqual([true, true, false, false])
  })

  it('cleans a detail: known values only, what and hit on Ill only, empty is null', () => {
    expect(cleanDetail({ what: 'flu', hit: 'stopped', note: '  ' }, 'ill')).toEqual(flu)
    expect(cleanDetail({ what: 'plague', hit: 'meh' }, 'ill')).toBeNull()
    expect(cleanDetail({ what: 'flu', note: 'left knee' }, 'injured')).toEqual({ what: null, hit: null, note: 'left knee' })
    expect(cleanDetail({}, 'ill')).toBeNull()
    expect(cleanDetail(null, 'ill')).toBeNull()
    expect(cleanDetail({ note: 'x'.repeat(100) }, 'ill').note).toHaveLength(80)
  })

  it('describes an Ill period with what it was and how it hit', () => {
    const p = { id: 'a', kind: 'ill', start: '2026-12-12', end: '2026-12-18' }
    expect(describePeriod(p, '2026-12-19', flu)).toBe("Ill · Flu / fever · couldn't train · 12 Dec – 18 Dec · 7 days")
    expect(describePeriod(p, '2026-12-19', { what: null, hit: 'through', note: null })).toBe('Ill · trained through it · 12 Dec – 18 Dec · 7 days')
    expect(describePeriod(p, '2026-12-19', { what: null, hit: null, note: 'meh' })).toBe('Ill 12 Dec – 18 Dec · 7 days')
    expect(describePeriod(Object.assign({}, p, { end: null }), '2026-12-19', { what: 'cold' })).toBe('Ill · Cold · since 12 Dec · ongoing')
    expect(detailLabels(ankle, flu)).toEqual([])
  })

  it('reads the note from the device for Ill and Injured, from the period otherwise', () => {
    expect(periodNote({ kind: 'ill', note: null }, { note: 'flu' })).toBe('flu')
    expect(periodNote({ kind: 'ill', note: 'old synced' }, null)).toBe('old synced')
    expect(periodNote({ kind: 'away', note: 'Font' }, { note: 'ignored' })).toBe('Font')
  })

  it('moves Ill and Injured notes off the period, once, keeping a detail already there', () => {
    const periods = [
      { id: 'a', kind: 'ill', start: '2026-12-01', end: null, note: 'a cold' },
      { id: 'b', kind: 'injured', start: '2026-12-01', end: null, note: 'wrist' },
      { id: 'c', kind: 'away', start: '2026-12-01', end: null, note: 'Font' },
    ]
    const out = splitLocalNotes(periods, { b: { what: null, hit: null, note: 'right wrist' } })
    expect(out.changed).toBe(true)
    expect(out.periods.map(p => p.note)).toEqual([null, null, 'Font'])
    expect(out.details).toEqual({
      a: { what: null, hit: null, note: 'a cold' },
      b: { what: null, hit: null, note: 'right wrist' },
    })
    expect(hasLocalNotes(periods)).toBe(true)
    expect(hasLocalNotes(out.periods)).toBe(false)
    const again = splitLocalNotes(out.periods, out.details)
    expect(again.changed).toBe(false)
    expect(again.details).toEqual(out.details)
  })

  it('drops details whose period is gone', () => {
    expect(pruneDetails([{ id: 'a' }], { a: flu, z: flu })).toEqual({ a: flu })
  })
})

describe('what the form saves', () => {
  const form = { kind: 'ill', start: '2026-11-24', end: '2026-12-14', note: ' Flu then bronchitis ', what: 'flu', hit: 'stopped' }

  it('keeps an illness off the period that is synced', () => {
    expect(splitForm(form)).toEqual({
      period: { kind: 'ill', start: '2026-11-24', end: '2026-12-14', note: null },
      detail: { what: 'flu', hit: 'stopped', note: 'Flu then bronchitis' },
    })
    expect(splitForm({ ...form, kind: 'injured' }).detail).toEqual({ what: null, hit: null, note: 'Flu then bronchitis' })
  })

  it('leaves nothing on the device for a kind whose note is synced', () => {
    const away = splitForm({ ...form, kind: 'away', end: null, note: 'Skiing' })
    expect(away).toEqual({ period: { kind: 'away', start: '2026-11-24', end: null, note: 'Skiing' }, detail: null })
  })

  it('says one day, not one days', () => {
    expect(describePeriod({ kind: 'away', start: '2026-12-10', end: '2026-12-10' }, T)).toMatch(/ 1 day$/)
  })
})

describe('on the calendar and in History', () => {
  const on = (date) => periodsOn([ankle, ill, old], date, T).map(p => p.id)

  it('covers its first and last day, and no more', () => {
    expect([on('2026-11-11'), on('2026-11-12'), on('2026-12-10'), on('2026-12-11')]).toEqual([[], ['a'], ['a'], []])
  })

  it('runs an open period to today, and a planned one to its end', () => {
    expect([on('2026-12-18'), on('2026-12-19')]).toEqual([['b'], []])
    expect(periodsOn([{ kind: 'away', start: '2026-12-17', end: '2026-12-20' }], '2026-12-20', T)).toHaveLength(1)
    expect(periodsOn(undefined, T, T)).toEqual([])
  })

  it('names what it was only where the device knows', () => {
    expect(periodTitle(ill, { what: 'flu', hit: 'stopped' })).toBe('Ill · Flu / fever')
    expect(periodTitle(ill)).toBe('Ill')
    expect(periodTitle(ankle, { what: 'flu' })).toBe('Injured')
  })

  it('says how long from its first day', () => {
    expect(periodLength(ill, T)).toBe('to 10 Dec · 29 days')
    expect(periodLength(ankle, T)).toBe('ongoing')
    expect(periodLength({ start: '2026-12-17', end: '2026-12-20' }, T)).toBe('until 20 Dec')
    expect(periodLength({ start: '2026-12-17', end: '2026-12-17' }, T)).toBe('1 day')
  })
})
