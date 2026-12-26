import { describe, it, expect } from 'vitest'
import { trackLayer, openLayers } from '../layers'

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
