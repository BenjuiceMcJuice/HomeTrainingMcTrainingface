import { describe, it, expect } from 'vitest'
import { gradeWindow } from '../gradeWindow'

var TODAY = '2026-12-23'
var n = 0

function session(date, climbs, extra) {
  n++
  return Object.assign({
    id: 's' + n, type: 'climb', date: date,
    climbs: climbs.map(function (c, i) {
      var boulder = c[0][0] === 'V'
      return {
        id: 's' + n + 'c' + i, grade: c[0], outcome: c[1], attempts: 1,
        discipline: boulder ? 'boulder' : (c[2] || 'lead'), gradeSystem: boulder ? 'v' : 'french',
      }
    }),
  }, extra)
}
function times(k, climb) { return Array.from({ length: k }, function () { return climb }) }

// Eight sends at a grade make it the base.
var baseV4 = session('2026-12-10', times(8, ['V4', 'sent']).concat([['V5', 'sent']]))

describe('gradeWindow', function () {
  it('starts at the bottom of the ladder with nothing logged', function () {
    expect(gradeWindow([], 'boulder', TODAY)).toEqual(['V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'])
    expect(gradeWindow(null, 'lead', TODAY)).toEqual(['4', '5', '5+', '6a', '6a+', '6b', '6b+'])
  })

  it('runs from three below the base to two above the best', function () {
    expect(gradeWindow([baseV4], 'boulder', TODAY)).toEqual(['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7'])
  })

  it('reads the best send when there is no base yet', function () {
    expect(gradeWindow([session('2026-12-10', [['V6', 'sent']])], 'boulder', TODAY))
      .toEqual(['V3', 'V4', 'V5', 'V6', 'V7', 'V8', 'V9'])
  })

  it('never offers fewer than seven, at either end of the ladder', function () {
    expect(gradeWindow([session('2026-12-10', times(8, ['V0', 'sent']))], 'boulder', TODAY))
      .toEqual(['V0', 'V1', 'V2', 'V3', 'V4', 'V5', 'V6'])
    expect(gradeWindow([session('2026-12-10', times(8, ['V17', 'sent']))], 'boulder', TODAY))
      .toEqual(['V11', 'V12', 'V13', 'V14', 'V15', 'V16', 'V17'])
  })

  it('falls back to the whole log after a long break', function () {
    var old = session('2024-03-01', times(8, ['V6', 'sent']))
    expect(gradeWindow([old], 'boulder', TODAY)[0]).toBe('V3')
  })

  it('keeps ropes and boulders apart, and lead and top rope together', function () {
    var tr = session('2026-12-10', times(8, ['7a', 'sent', 'toprope']))
    expect(gradeWindow([tr], 'lead', TODAY)).toEqual(gradeWindow([tr], 'toprope', TODAY))
    expect(gradeWindow([tr], 'lead', TODAY)).toContain('7b')
    expect(gradeWindow([tr], 'boulder', TODAY)[0]).toBe('V0')
  })

  it('ignores the session still being logged, so the buttons do not move', function () {
    var live = session(TODAY, [['V9', 'sent']], { endedAt: null })
    expect(gradeWindow([live, baseV4], 'boulder', TODAY)).toEqual(gradeWindow([baseV4], 'boulder', TODAY))
  })
})
