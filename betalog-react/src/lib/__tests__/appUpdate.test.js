import { describe, it, expect } from 'vitest'
import { onNewWorker } from '../appUpdate'

describe('onNewWorker', function () {
  it('does nothing on a first install: the page is already the new version', function () {
    expect(onNewWorker(false, false)).toBe('nothing')
    expect(onNewWorker(false, true)).toBe('nothing')
  })
  it('switches by itself only while the app has not been touched', function () {
    expect(onNewWorker(true, false)).toBe('reload')
    expect(onNewWorker(true, true)).toBe('offer')
  })
})
