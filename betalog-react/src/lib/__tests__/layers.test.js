import { describe, it, expect } from 'vitest'
import { trackLayer, openLayers, holdPage, pageHeld } from '../layers'

describe('open layers', function () {
  it('counts what is on screen, in whatever order it closes', function () {
    var a = trackLayer()
    var b = trackLayer()
    expect(openLayers()).toBe(2)
    a()
    expect(openLayers()).toBe(1)
    b()
    expect(openLayers()).toBe(0)
  })
})

describe('a held page', function () {
  it('stays held until everything holding it lets go', function () {
    expect(pageHeld()).toBe(false)
    var a = holdPage()
    var b = holdPage()
    a()
    expect(pageHeld()).toBe(true)
    b()
    expect(pageHeld()).toBe(false)
  })
})
