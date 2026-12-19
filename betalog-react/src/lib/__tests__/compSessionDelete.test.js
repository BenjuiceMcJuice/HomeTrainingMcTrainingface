import { describe, it, expect } from 'vitest'
import { markCompGone, sessionDeletable, COMP_SESSION_LOCK_DAYS } from '../competition'

// BTL-B138 — deleting a comp, or never closing it, left every entrant with a
// session whose Delete button never came back.
function compSession(status, date, extra) {
  return { id: 'comp-CP-ABC', type: 'climb', date: date, comp: Object.assign({ code: 'CP-ABC', name: 'Winter bloc', status: status }, extra || {}) }
}

describe('sessionDeletable', function () {
  it('any ordinary session', function () {
    expect(sessionDeletable({ id: 'x', type: 'climb', date: '2026-12-19' }, '2026-12-19')).toBe(true)
  })
  it('not a comp session while the comp runs', function () {
    expect(sessionDeletable(compSession('live', '2026-12-19'), '2026-12-19')).toBe(false)
  })
  it('a comp session once the comp is closed', function () {
    expect(sessionDeletable(compSession('closed', '2026-12-19'), '2026-12-19')).toBe(true)
  })
  it('a comp session whose comp was deleted', function () {
    expect(sessionDeletable(compSession('live', '2026-12-19', { gone: true }), '2026-12-19')).toBe(true)
  })
  it('a week after the comp even if nobody closed it', function () {
    expect(COMP_SESSION_LOCK_DAYS).toBe(7)
    expect(sessionDeletable(compSession('live', '2026-12-12'), '2026-12-19')).toBe(false)
    expect(sessionDeletable(compSession('live', '2026-12-11'), '2026-12-19')).toBe(true)
  })
  it('counts days across the clocks going back', function () {
    expect(sessionDeletable(compSession('live', '2026-10-20'), '2026-10-27')).toBe(false)
    expect(sessionDeletable(compSession('live', '2026-10-20'), '2026-10-28')).toBe(true)
  })
})

describe('markCompGone', function () {
  it('closes and marks the comp, keeps the card', function () {
    var s = compSession('live', '2026-12-19', { card: { p1: { attempts: 2, top: true } } })
    var next = markCompGone(s, '2026-12-19T10:00:00.000Z')
    expect(next.comp.status).toBe('closed')
    expect(next.comp.gone).toBe(true)
    expect(next.comp.card).toEqual(s.comp.card)
    expect(next.updatedAt).toBe('2026-12-19T10:00:00.000Z')
    expect(s.comp.status).toBe('live')
  })
  it('returns the same session when already marked, or not a comp', function () {
    var gone = markCompGone(compSession('live', '2026-12-19'), 'now')
    expect(markCompGone(gone, 'later')).toBe(gone)
    var plain = { id: 'x' }
    expect(markCompGone(plain, 'now')).toBe(plain)
  })
})
