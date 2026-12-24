import { describe, it, expect } from 'vitest'
import { orderWidgets, DEFAULT_WIDGET_ORDER } from '../widgetOrder'

describe('orderWidgets', function () {
  it('opens on climbing for an account that has never moved a widget', function () {
    expect(orderWidgets(undefined).slice(0, 4)).toEqual(['boulderLevel', 'ropeLevel', 'activityCalendar', 'shameometer'])
  })

  it('leaves a saved order alone', function () {
    var mine = ['shameometer', 'weight', 'alcoholFree', 'boulderLevel', 'ropeLevel', 'cardioStats', 'activityCalendar', 'coachTip', 'mood']
    expect(orderWidgets(mine)).toEqual(mine)
  })

  it('drops a widget that is gone and adds a new one at the end', function () {
    var got = orderWidgets(['weight', 'trainingLoad', 'boulderLevel'])
    expect(got.slice(0, 2)).toEqual(['weight', 'boulderLevel'])
    expect(got.slice().sort()).toEqual(DEFAULT_WIDGET_ORDER.slice().sort())
  })
})
