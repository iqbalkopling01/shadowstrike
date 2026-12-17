import {
  afterEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest'

const tfMocks = vi.hoisted(() => ({
  ready: vi.fn(),
  setBackend: vi.fn(),
}))

const detectorMocks = vi.hoisted(() => ({
  createDetector: vi.fn(),
  detector: {
    dispose: vi.fn(),
    estimatePoses: vi.fn(),
  },
}))

vi.mock('@tensorflow/tfjs-core', () => ({
  ready: tfMocks.ready,
  setBackend: tfMocks.setBackend,
}))

vi.mock('@tensorflow/tfjs-backend-webgl', () => ({}))

vi.mock('@tensorflow-models/pose-detection', () => ({
  SupportedModels: {
    BlazePose: 'BlazePose',
  },
  createDetector: detectorMocks.createDetector,
}))

import {
  acquirePoseDetector,
  detectPose,
  disposePoseDetector,
  getPoseDetectorLeaseCount,
  isPoseModelReady,
  releasePoseDetector,
} from '../poseDetector'

describe('pose detector lifecycle', () => {
  afterEach(async () => {
    disposePoseDetector()
    await Promise.resolve()
    vi.clearAllMocks()
  })

  it('shares one initialization across concurrent leases', async () => {
    tfMocks.ready.mockResolvedValue()
    tfMocks.setBackend.mockResolvedValue()
    detectorMocks.createDetector.mockResolvedValue(
      detectorMocks.detector
    )

    const [first, second] = await Promise.all([
      acquirePoseDetector(),
      acquirePoseDetector(),
    ])

    expect(first).toBe(detectorMocks.detector)
    expect(second).toBe(detectorMocks.detector)
    expect(detectorMocks.createDetector).toHaveBeenCalledOnce()
    expect(getPoseDetectorLeaseCount()).toBe(2)
    expect(isPoseModelReady()).toBe(true)
  })

  it('disposes only after the final lease is released', async () => {
    tfMocks.ready.mockResolvedValue()
    tfMocks.setBackend.mockResolvedValue()
    detectorMocks.createDetector.mockResolvedValue(
      detectorMocks.detector
    )

    await acquirePoseDetector()
    await acquirePoseDetector()
    releasePoseDetector()
    await Promise.resolve()

    expect(detectorMocks.detector.dispose).not.toHaveBeenCalled()
    expect(getPoseDetectorLeaseCount()).toBe(1)

    releasePoseDetector()
    await Promise.resolve()

    expect(detectorMocks.detector.dispose).toHaveBeenCalledOnce()
    expect(isPoseModelReady()).toBe(false)
  })

  it('forwards inference to the acquired detector', async () => {
    tfMocks.ready.mockResolvedValue()
    tfMocks.setBackend.mockResolvedValue()
    detectorMocks.createDetector.mockResolvedValue(
      detectorMocks.detector
    )
    detectorMocks.detector.estimatePoses.mockResolvedValue([])

    await acquirePoseDetector()

    await expect(detectPose({})).resolves.toEqual([])
    expect(detectorMocks.detector.estimatePoses).toHaveBeenCalledWith({})
  })
})
