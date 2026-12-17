// @vitest-environment jsdom

import {
  act,
  StrictMode,
} from 'react'
import {
  createRoot,
} from 'react-dom/client'
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

import WebcamFeed from '../WebcamFeed'
import {
  useGameStore,
} from '../../store/gameStore'

const poseMocks = vi.hoisted(() => ({
  acquirePoseDetector: vi.fn(),
  detectPose: vi.fn(),
  isPoseModelReady: vi.fn(),
  releasePoseDetector: vi.fn(),
}))

const motionMocks = vi.hoisted(() => ({
  getDebug: vi.fn(),
  reset: vi.fn(),
  update: vi.fn(),
}))

vi.mock('../../pose/poseDetector', () => ({
  acquirePoseDetector: poseMocks.acquirePoseDetector,
  detectPose: poseMocks.detectPose,
  isPoseModelReady: poseMocks.isPoseModelReady,
  releasePoseDetector: poseMocks.releasePoseDetector,
}))

vi.mock('../../pose/motionDetector', () => ({
  createMotionDetector: vi.fn(() => ({
    getDebug: motionMocks.getDebug,
    reset: motionMocks.reset,
    update: motionMocks.update,
  })),
}))

vi.mock('../../utils/drawPose', () => ({
  drawPose: vi.fn(),
}))

const completePose = [
  {
    keypoints: [
      'nose',
      'left_shoulder',
      'right_shoulder',
      'left_elbow',
      'right_elbow',
      'left_wrist',
      'right_wrist',
    ].map((name, index) => ({
      name,
      x: 100 + index,
      y: 200 + index,
      z: 0,
      score: 0.9,
    })),
  },
]

function createStream() {
  const track = {
    readyState: 'live',
    stop: vi.fn(),
  }

  return {
    getTracks: vi.fn(() => [track]),
    getVideoTracks: vi.fn(() => [track]),
    track,
  }
}

function createDeferred() {
  let resolve

  return {
    promise: new Promise((nextResolve) => {
      resolve = nextResolve
    }),
    resolve,
  }
}

async function flushMicrotasks() {
  await act(async () => {
    await Promise.resolve()
    await Promise.resolve()
    await Promise.resolve()
  })
}

describe('WebcamFeed runtime pipeline', () => {
  let container
  let root
  let currentTime
  let stream
  let frameCallbacks
  let nextFrameId

  beforeEach(() => {
    globalThis.IS_REACT_ACT_ENVIRONMENT = true
    vi.clearAllMocks()
    currentTime = 200
    frameCallbacks = new Map()
    nextFrameId = 1
    stream = createStream()
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)

    useGameStore.getState().resetGame()
    poseMocks.acquirePoseDetector.mockResolvedValue({})
    poseMocks.isPoseModelReady.mockReturnValue(true)
    poseMocks.detectPose.mockResolvedValue(completePose)
    motionMocks.update.mockReturnValue([])
    motionMocks.getDebug.mockReturnValue({
      trackingValid: true,
      leftInGuard: true,
      rightInGuard: true,
    })

    Object.defineProperty(
      navigator,
      'mediaDevices',
      {
        configurable: true,
        value: {
          getUserMedia: vi.fn().mockResolvedValue(stream),
        },
      }
    )
    Object.defineProperty(
      HTMLMediaElement.prototype,
      'readyState',
      {
        configurable: true,
        get: () => 4,
      }
    )
    Object.defineProperty(
      HTMLVideoElement.prototype,
      'videoWidth',
      {
        configurable: true,
        get: () => 640,
      }
    )
    Object.defineProperty(
      HTMLVideoElement.prototype,
      'videoHeight',
      {
        configurable: true,
        get: () => 480,
      }
    )
    Object.defineProperty(
      HTMLMediaElement.prototype,
      'play',
      {
        configurable: true,
        value: vi.fn().mockResolvedValue(),
      }
    )
    Object.defineProperty(
      HTMLCanvasElement.prototype,
      'getContext',
      {
        configurable: true,
        value: vi.fn(() => ({})),
      }
    )

    vi.spyOn(performance, 'now').mockImplementation(
      () => currentTime
    )
    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn((callback) => {
        const frameId = nextFrameId
        nextFrameId += 1
        frameCallbacks.set(frameId, callback)
        return frameId
      })
    )
    vi.stubGlobal(
      'cancelAnimationFrame',
      vi.fn((frameId) => {
        frameCallbacks.delete(frameId)
      })
    )
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    vi.restoreAllMocks()
    vi.unstubAllGlobals()
  })

  it('moves a non-empty mocked pose through diagnostics and motion debug', async () => {
    await act(async () => {
      root.render(<WebcamFeed />)
    })
    await flushMicrotasks()

    const diagnostics =
      useGameStore.getState().pipelineDiagnostics

    expect(poseMocks.acquirePoseDetector).toHaveBeenCalledOnce()
    expect(poseMocks.detectPose).toHaveBeenCalledOnce()
    expect(diagnostics).toMatchObject({
      cameraReady: true,
      inferenceCallCount: 1,
      inferenceErrorCount: 0,
      rawPoseCount: 1,
      rawKeypointCount: 7,
      normalizedKeypointCount: 7,
      requiredLandmarksValid: true,
      pipelineStatus: 'normalized_pose_valid',
      firstKeypointName: 'nose',
      firstKeypointScore: 0.9,
      firstKeypointXFinite: true,
      firstKeypointYFinite: true,
      firstNormalizedKeypoint: {
        name: 'nose',
        score: 0.9,
      },
    })
    expect(useGameStore.getState().motionDebug).toMatchObject({
      trackingValid: true,
    })
  })

  it('publishes an explicit no-pose reason for an empty inference result', async () => {
    poseMocks.detectPose.mockResolvedValue([])

    await act(async () => {
      root.render(<WebcamFeed />)
    })
    await flushMicrotasks()

    expect(
      useGameStore.getState().pipelineDiagnostics
    ).toMatchObject({
      inferenceCallCount: 1,
      rawPoseCount: 0,
      rawKeypointCount: 0,
      normalizedKeypointCount: 0,
      pipelineStatus: 'no_pose_detected',
      trackingInvalidReason: 'no_pose_detected',
    })
  })

  it('forwards canonical nested-position keypoints to the motion detector', async () => {
    poseMocks.detectPose.mockResolvedValue([
      {
        keypoints: completePose[0].keypoints.map(
          (point) => ({
            name: point.name,
            position: {
              x: point.x,
              y: point.y,
              z: point.z,
            },
            visibility: point.score,
          })
        ),
      },
    ])

    await act(async () => {
      root.render(<WebcamFeed />)
    })
    await flushMicrotasks()

    expect(motionMocks.update).toHaveBeenCalledWith(
      expect.objectContaining({
        coordinateUnits: 'video_pixels',
        keypoints: expect.arrayContaining([
          expect.objectContaining({
            name: 'left_shoulder',
            x: 101,
            y: 201,
            score: 0.9,
            visibility: 0.9,
          }),
        ]),
      })
    )
    expect(
      useGameStore.getState().pipelineDiagnostics
    ).toMatchObject({
      firstKeypointXFinite: true,
      firstKeypointYFinite: true,
      firstKeypointScore: 0.9,
      pipelineStatus: 'normalized_pose_valid',
    })
  })

  it('records inference failure without misclassifying it as a camera failure', async () => {
    poseMocks.detectPose.mockRejectedValue(
      new Error('inference failed')
    )

    await act(async () => {
      root.render(<WebcamFeed />)
    })
    await flushMicrotasks()

    expect(
      useGameStore.getState().pipelineDiagnostics
    ).toMatchObject({
      failureStage: 'running_inference',
      inferenceCallCount: 1,
      inferenceErrorCount: 1,
      trackingInvalidReason: 'pose_inference_failed',
      permissionState: 'granted',
    })
  })

  it('does not overlap inference and stops the stream on unmount', async () => {
    const deferred = createDeferred()
    poseMocks.detectPose.mockReturnValue(deferred.promise)

    await act(async () => {
      root.render(<WebcamFeed />)
    })
    await flushMicrotasks()

    expect(poseMocks.detectPose).toHaveBeenCalledOnce()

    await act(async () => {
      root.unmount()
      deferred.resolve([])
      await Promise.resolve()
    })

    expect(stream.track.stop).toHaveBeenCalledOnce()
    expect(useGameStore.getState().pipelineDiagnostics).toMatchObject({
      webcamMounted: false,
      streamActive: false,
    })
  })

  it('does not leave a live stream after StrictMode remount cleanup', async () => {
    const firstStream = createStream()
    const secondStream = createStream()
    navigator.mediaDevices.getUserMedia
      .mockResolvedValueOnce(firstStream)
      .mockResolvedValueOnce(secondStream)

    await act(async () => {
      root.render(
        <StrictMode>
          <WebcamFeed />
        </StrictMode>
      )
    })
    await flushMicrotasks()

    await act(async () => {
      root.unmount()
    })

    expect(firstStream.track.stop).toHaveBeenCalled()
    expect(secondStream.track.stop).toHaveBeenCalled()
  })
})
