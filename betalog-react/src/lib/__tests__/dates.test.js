/* global process */
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { localIso, localToday, dayHeading } from '../dates'

// BTL-B141 — dates were taken from toISOString(), the UTC day, so in BST a
// session logged between midnight and 01:00 was dated yesterday.
describe('local dates', function () {
  var tz
  beforeEach(function () { tz = process.env.TZ; process.env.TZ = 'Europe/London' })
  afterEach(function () { process.env.TZ = tz; vi.useRealTimers() })

  it('00:30 BST is today, not yesterday', function () {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-07-01T23:30:00Z'))   // 00:30 on 2 July in London
    expect(localToday()).toBe('2026-07-02')
  })

  it('23:30 GMT in winter is still today', function () {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-19T23:30:00Z'))
    expect(localToday()).toBe('2026-12-19')
  })

  it('reads a Date or a timestamp, zero-padded', function () {
    expect(localIso(new Date(2026, 0, 5, 0, 10))).toBe('2026-01-05')
    expect(localIso(new Date(2026, 8, 30, 23, 59).getTime())).toBe('2026-09-30')
  })

  it('local midnight in BST is that day (toISOString gave the day before)', function () {
    var d = new Date('2026-07-02T00:00:00')
    expect(localIso(d)).toBe('2026-07-02')
    expect(d.toISOString().slice(0, 10)).toBe('2026-07-01')
  })
})

describe('dayHeading', function () {
  it('names the year only when it is not this one', function () {
    expect(dayHeading('2026-12-17', '2026-12-23')).toBe('Thu 17 Dec')
    expect(dayHeading('2025-12-17', '2026-12-23')).toContain('2025')
  })
})
