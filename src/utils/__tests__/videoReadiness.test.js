import {
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import {
  waitForVideoDimensions,
  waitForVideoMetadata,
} from '../videoReadiness'

function createVideo({
  readyState = 0,
  videoWidth = 0,
  videoHeight = 0,
} = {}) {
  const listeners = new Map()

  return {
    readyState,
    videoWidth,
    videoHeight,
    addEventListener: vi.fn((name, listener) => {
      listeners.set(name, listener)
    }),
    removeEventListener: vi.fn((name) => {
      listeners.delete(name)
    }),
    emit(name) {
      listeners.get(name)?.()
    },
  }
}

describe('video readiness waits', () => {
  it('resolves metadata when the video dispatches loadedmetadata', async () => {
    const video = createVideo()
    const clearTimeoutFn = vi.fn()
    const promise = waitForVideoMetadata(video, {
      setTimeoutFn: vi.fn(() => 1),
      clearTimeoutFn,
    })

    video.emit('loadedmetadata')

    await expect(promise).resolves.toBeUndefined()
    expect(clearTimeoutFn).toHaveBeenCalledWith(1)
  })

  it('reports a metadata timeout with a bounded reason', async () => {
    const video = createVideo()
    let timeoutCallback

    const promise = waitForVideoMetadata(video, {
      setTimeoutFn: vi.fn((callback) => {
        timeoutCallback = callback
        return 2
      }),
      clearTimeoutFn: vi.fn(),
    })

    timeoutCallback()

    await expect(promise).rejects.toMatchObject({
      code: 'video_metadata_timeout',
    })
  })

  it('resolves dimensions and cancels its scheduled frame', async () => {
    const video = createVideo()
    let frameCallback
    const cancelFrame = vi.fn()

    const promise = waitForVideoDimensions(video, {
      setTimeoutFn: vi.fn(() => 3),
      clearTimeoutFn: vi.fn(),
      requestFrame: vi.fn((callback) => {
        frameCallback = callback
        return 4
      }),
      cancelFrame,
    })

    video.videoWidth = 640
    video.videoHeight = 480
    frameCallback()

    await expect(promise).resolves.toBeUndefined()
    expect(cancelFrame).toHaveBeenCalledWith(4)
  })

  it('cancels a pending dimensions wait when its signal aborts', async () => {
    const video = createVideo()
    const controller = new AbortController()
    const cancelFrame = vi.fn()

    const promise = waitForVideoDimensions(video, {
      signal: controller.signal,
      setTimeoutFn: vi.fn(() => 5),
      clearTimeoutFn: vi.fn(),
      requestFrame: vi.fn(() => 6),
      cancelFrame,
    })

    controller.abort()

    await expect(promise).rejects.toMatchObject({
      code: 'video_wait_cancelled',
    })
    expect(cancelFrame).toHaveBeenCalledWith(6)
  })
})
