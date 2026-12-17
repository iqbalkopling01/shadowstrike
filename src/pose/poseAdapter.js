export const MEDIAPIPE_LANDMARK_NAMES = {
  0: 'nose',
  11: 'left_shoulder',
  12: 'right_shoulder',
  13: 'left_elbow',
  14: 'right_elbow',
  15: 'left_wrist',
  16: 'right_wrist',
  23: 'left_hip',
  24: 'right_hip',
}

export const CANONICAL_COORDINATE_UNITS =
  'video_pixels'

const KEYPOINT_NAME_ALIASES = {
  leftshoulder: 'left_shoulder',
  rightshoulder: 'right_shoulder',
  leftelbow: 'left_elbow',
  rightelbow: 'right_elbow',
  leftwrist: 'left_wrist',
  rightwrist: 'right_wrist',
  lefthip: 'left_hip',
  righthip: 'right_hip',
}

function finiteOrNull(value) {
  return Number.isFinite(value)
    ? value
    : null
}

export function getKeypointScore(point) {
  const keypoint = point ?? {}
  const candidates = [
    keypoint.score,
    keypoint.visibility,
    keypoint.confidence,
    keypoint.presence,
  ]

  return candidates.find(Number.isFinite) ?? null
}

export function getKeypointVisibility(point) {
  const keypoint = point ?? {}
  const candidates = [
    keypoint.visibility,
    keypoint.score,
    keypoint.confidence,
    keypoint.presence,
  ]

  return candidates.find(Number.isFinite) ?? null
}

export function getKeypointCoordinate(
  point,
  coordinate
) {
  const keypoint = point ?? {}

  return finiteOrNull(
    keypoint[coordinate]
  ) ?? finiteOrNull(
    keypoint.position?.[coordinate]
  )
}

export function normalizeKeypointName(name) {
  if (typeof name !== 'string') {
    return null
  }

  const normalized =
    name
      .trim()
      .replace(/([a-z])([A-Z])/g, '$1_$2')
      .replace(/[\s-]+/g, '_')
      .toLowerCase()

  return KEYPOINT_NAME_ALIASES[
    normalized.replaceAll('_', '')
  ] ?? normalized
}

export function getFirstPose(result) {
  return Array.isArray(result)
    ? result[0] ?? null
    : result ?? null
}

export function getRawKeypoints(result) {
  const pose = getFirstPose(result)

  if (Array.isArray(pose?.keypoints)) {
    return pose.keypoints
  }

  if (Array.isArray(pose?.poseLandmarks)) {
    return pose.poseLandmarks
  }

  if (Array.isArray(pose?.landmarks)) {
    return pose.landmarks
  }

  return []
}

function normalizeNamedKeypoint(point) {
  return {
    name: normalizeKeypointName(point.name),
    x: getKeypointCoordinate(point, 'x'),
    y: getKeypointCoordinate(point, 'y'),
    z: getKeypointCoordinate(point, 'z'),
    score: getKeypointScore(point),
    visibility: getKeypointVisibility(point),
  }
}

function normalizeIndexedLandmarks(landmarks = []) {
  return Object.entries(MEDIAPIPE_LANDMARK_NAMES)
    .map(([index, name]) => {
      const point =
        landmarks[Number(index)]

      if (!point) {
        return null
      }

      return {
        name,
        x: getKeypointCoordinate(point, 'x'),
        y: getKeypointCoordinate(point, 'y'),
        z: getKeypointCoordinate(point, 'z'),
        score: getKeypointScore(point),
        visibility: getKeypointVisibility(point),
      }
    })
    .filter(Boolean)
}

export function normalizePoseResult(result) {
  const pose = getFirstPose(result)

  if (!pose) {
    return {
      keypoints: [],
      worldLandmarks: [],
      coordinateUnits:
        CANONICAL_COORDINATE_UNITS,
      timestamp: performance.now(),
    }
  }

  if (Array.isArray(pose.keypoints)) {
    return {
      keypoints:
        pose.keypoints.map(normalizeNamedKeypoint),
      worldLandmarks:
        pose.keypoints3D ?? [],
      coordinateUnits:
        CANONICAL_COORDINATE_UNITS,
      timestamp:
        pose.timestamp ?? performance.now(),
    }
  }

  const landmarks =
    pose.poseLandmarks ??
    pose.landmarks ??
    []

  return {
    keypoints:
      normalizeIndexedLandmarks(landmarks),
    worldLandmarks:
      pose.poseWorldLandmarks ??
      pose.worldLandmarks ??
      [],
    coordinateUnits:
      CANONICAL_COORDINATE_UNITS,
    timestamp:
      pose.timestamp ?? performance.now(),
  }
}
