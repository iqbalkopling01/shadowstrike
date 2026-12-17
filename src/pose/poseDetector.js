import * as tf from '@tensorflow/tfjs-core'

import '@tensorflow/tfjs-backend-webgl'

import * as poseDetection
  from '@tensorflow-models/pose-detection'

let detector = null
let poseModelReady = false
let detectorPromise = null
let detectorLeaseCount = 0
let disposalScheduled = false

async function createPoseDetector() {
  await tf.ready()

  await tf.setBackend('webgl')

  return poseDetection.createDetector(
    poseDetection.SupportedModels.BlazePose,
    {
      runtime: 'tfjs',
      modelType: 'lite',
    }
  )
}

export async function initPose() {
  if (detector) {
    return detector
  }

  if (!detectorPromise) {
    detectorPromise =
      createPoseDetector()
        .then((nextDetector) => {
          detector = nextDetector
          poseModelReady = true
          return detector
        })
        .finally(() => {
          detectorPromise = null
        })
  }

  return detectorPromise
}

export async function acquirePoseDetector() {
  const activeDetector =
    await initPose()

  detectorLeaseCount += 1
  disposalScheduled = false

  return activeDetector
}

export function releasePoseDetector() {
  detectorLeaseCount =
    Math.max(0, detectorLeaseCount - 1)

  if (detectorLeaseCount || disposalScheduled) {
    return
  }

  disposalScheduled = true

  queueMicrotask(() => {
    disposalScheduled = false

    if (!detectorLeaseCount) {
      disposePoseDetector()
    }
  })
}

export function disposePoseDetector() {
  detector?.dispose()
  detector = null
  poseModelReady = false
  detectorPromise = null
  detectorLeaseCount = 0
  disposalScheduled = false
}

export function getPoseDetectorLeaseCount() {
  return detectorLeaseCount
}

export function isPoseModelReady() {
  return poseModelReady
}

export async function detectPose(
  videoElement
) {

  if (!detector) {
    return null
  }

  const poses =
    await detector.estimatePoses(
      videoElement
    )

  return poses
}
