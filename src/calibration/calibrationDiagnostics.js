import {
  CANONICAL_COORDINATE_UNITS,
  getFirstPose,
  getKeypointCoordinate,
  getKeypointScore,
  getKeypointVisibility,
  getRawKeypoints,
} from '../pose/poseAdapter'

export const POSE_PIPELINE_STATUSES = {
  NO_POSE_DETECTED: 'no_pose_detected',
  POSE_HAS_NO_KEYPOINTS: 'pose_has_no_keypoints',
  KEYPOINT_NAMES_UNMAPPED: 'keypoint_names_unmapped',
  KEYPOINT_SCORES_MISSING: 'keypoint_scores_missing',
  KEYPOINT_COORDINATES_MISSING: 'keypoint_coordinates_missing',
  REQUIRED_KEYPOINTS_LOW_SCORE: 'required_keypoints_low_score',
  NORMALIZED_POSE_VALID: 'normalized_pose_valid',
  DETECTOR_NOT_RECEIVING_POSE: 'detector_not_receiving_pose',
}

export const UPPER_BODY_LANDMARKS = [
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
]

export const TORSO_LANDMARKS = [
  ...UPPER_BODY_LANDMARKS,
  'left_hip',
  'right_hip',
]

export function finiteOrNull(value) {
  return Number.isFinite(value)
    ? value
    : null
}

export function formatMetric(
  value,
  digits = 2
) {
  return Number.isFinite(value)
    ? value.toFixed(digits)
    : 'N/A'
}

export function getCameraErrorReason(error) {
  if (!error) {
    return 'camera_start_failed'
  }

  if (error.name === 'NotAllowedError') {
    return 'camera_permission_denied'
  }

  if (error.name === 'NotFoundError') {
    return 'camera_not_found'
  }

  if (error.name === 'NotReadableError') {
    return 'camera_in_use'
  }

  if (error.name === 'OverconstrainedError') {
    return 'camera_constraints_failed'
  }

  if (error.name === 'SecurityError') {
    return 'camera_security_error'
  }

  return 'camera_start_failed'
}

export function getPipelineErrorReason(
  error,
  stage
) {
  if (error?.code) {
    return error.code
  }

  if (stage === 'requesting_camera') {
    return getCameraErrorReason(error)
  }

  if (stage === 'checking_media_devices') {
    return 'media_devices_unavailable'
  }

  if (stage === 'video_element_ready') {
    return 'video_element_unavailable'
  }

  if (stage === 'starting_video') {
    return 'video_play_failed'
  }

  if (stage === 'initializing_pose_model') {
    return 'pose_model_init_failed'
  }

  if (stage === 'running_inference') {
    return 'pose_inference_failed'
  }

  return 'pipeline_start_failed'
}

export function getCameraReady({
  streamActive,
  videoElementAvailable,
  metadataLoaded,
  videoReadyState,
  videoWidth,
  videoHeight,
}) {
  return Boolean(
    streamActive &&
    videoElementAvailable &&
    metadataLoaded &&
    videoReadyState >= 2 &&
    videoWidth > 0 &&
    videoHeight > 0
  )
}

const TORSO_REQUIRED_SCENARIOS = [
  'CAL-13',
  'CAL-14',
  'CAL-15',
  'CAL-16',
]

export function getTrackingEnabled({
  gameState,
  calibrationModeActive,
}) {
  return gameState === 'playing' || calibrationModeActive
}

export function getCombatEnabled({
  gameState,
  calibrationModeActive,
}) {
  return gameState === 'playing' && !calibrationModeActive
}

export function getRequiredLandmarks(scenarioId) {
  return TORSO_REQUIRED_SCENARIOS.includes(scenarioId)
    ? TORSO_LANDMARKS
    : UPPER_BODY_LANDMARKS
}

export function getLandmarkVisibility(
  keypoints = []
) {
  return Object.fromEntries(
    [
      ...new Set(TORSO_LANDMARKS),
    ].map((name) => {
      const point =
        keypoints.find((item) => item.name === name)

      return [
        name,
        finiteOrNull(point?.score),
      ]
    })
  )
}

function boundedNames(keypoints = []) {
  return keypoints
    .map((point) =>
      typeof point?.name === 'string'
        ? point.name
        : null
    )
    .filter(Boolean)
    .slice(0, 40)
}

function getRequiredLandmarkSnapshot(
  keypoints,
  scenarioId,
  minScore
) {
  const status =
    getLandmarkStatus({
      keypoints,
      scenarioId,
      minScore,
    })

  return {
    status,
    presence: Object.fromEntries(
      status.required.map((name) => [
        name,
        keypoints.some((point) =>
          point?.name === name
        ),
      ])
    ),
    scores: Object.fromEntries(
      status.required.map((name) => [
        name,
        finiteOrNull(
          keypoints.find((point) =>
            point?.name === name
          )?.score
        ),
      ])
    ),
    coordinatesFinite: Object.fromEntries(
      status.required.map((name) => {
        const point =
          keypoints.find((item) =>
            item?.name === name
          )

        return [
          name,
          Number.isFinite(point?.x) &&
          Number.isFinite(point?.y),
        ]
      })
    ),
    confidenceFinite: Object.fromEntries(
      status.required.map((name) => [
        name,
        Number.isFinite(
          keypoints.find((point) =>
            point?.name === name
          )?.score
        ),
      ])
    ),
  }
}

export function getPosePipelineStatus({
  rawPoseCount = 0,
  rawKeypointCount = 0,
  normalizedKeypointCount = 0,
  requiredLandmarkPresence = {},
  requiredLandmarkScore = {},
  requiredLandmarkCoordinatesFinite = {},
  requiredLandmarkConfidenceFinite = {},
  minScore = 0.35,
  detectorFrames = 0,
}) {
  if (rawPoseCount === 0) {
    return POSE_PIPELINE_STATUSES.NO_POSE_DETECTED
  }

  if (rawKeypointCount === 0) {
    return POSE_PIPELINE_STATUSES.POSE_HAS_NO_KEYPOINTS
  }

  if (normalizedKeypointCount === 0) {
    return POSE_PIPELINE_STATUSES.KEYPOINT_NAMES_UNMAPPED
  }

  const requiredNames =
    Object.keys(requiredLandmarkPresence)
  const presentNames =
    requiredNames.filter((name) =>
      requiredLandmarkPresence[name]
    )

  if (
    requiredNames.length > 0 &&
    presentNames.length === 0
  ) {
    return POSE_PIPELINE_STATUSES.KEYPOINT_NAMES_UNMAPPED
  }

  if (
    presentNames.some((name) =>
      !requiredLandmarkCoordinatesFinite[name]
    )
  ) {
    return POSE_PIPELINE_STATUSES.KEYPOINT_COORDINATES_MISSING
  }

  const availableScores =
    presentNames.map((name) =>
      requiredLandmarkScore[name]
    )

  if (
    presentNames.length > 0 &&
    availableScores.every((score, index) =>
      !requiredLandmarkConfidenceFinite[
        presentNames[index]
      ] || !Number.isFinite(score)
    )
  ) {
    return POSE_PIPELINE_STATUSES.KEYPOINT_SCORES_MISSING
  }

  const requiredAreValid =
    requiredNames.length > 0 &&
    requiredNames.every((name) =>
      requiredLandmarkPresence[name] &&
      requiredLandmarkCoordinatesFinite[name] &&
      requiredLandmarkConfidenceFinite[name] &&
      Number.isFinite(
        requiredLandmarkScore[name]
      ) &&
      requiredLandmarkScore[name] >= minScore
    )

  if (!requiredAreValid) {
    return POSE_PIPELINE_STATUSES.REQUIRED_KEYPOINTS_LOW_SCORE
  }

  if (detectorFrames === 0) {
    return POSE_PIPELINE_STATUSES.DETECTOR_NOT_RECEIVING_POSE
  }

  return POSE_PIPELINE_STATUSES.NORMALIZED_POSE_VALID
}

export function buildPoseDiagnosticSnapshot({
  poseResult,
  normalizedPose,
  scenarioId = 'CAL-01',
  minScore = 0.35,
  detectorFrames = 0,
}) {
  const rawPose = getFirstPose(poseResult)
  const rawKeypoints =
    getRawKeypoints(poseResult)
  const keypoints =
    normalizedPose?.keypoints ?? []
  const required =
    getRequiredLandmarkSnapshot(
      keypoints,
      scenarioId,
      minScore
    )
  const firstKeypoint = rawKeypoints[0] ?? null
  const firstNormalizedKeypoint =
    keypoints[0] ?? null
  const rawPoseCount =
    Array.isArray(poseResult)
      ? poseResult.length
      : rawPose
        ? 1
        : 0
  const snapshot = {
    rawPoseCount,
    rawKeypointCount: rawKeypoints.length,
    normalizedKeypointCount: keypoints.length,
    firstKeypointName:
      typeof firstKeypoint?.name === 'string'
        ? firstKeypoint.name
        : null,
    firstKeypointScore:
      getKeypointScore(firstKeypoint),
    firstKeypointVisibility:
      getKeypointVisibility(firstKeypoint),
    firstKeypointXFinite:
      Number.isFinite(
        getKeypointCoordinate(firstKeypoint, 'x')
      ),
    firstKeypointYFinite:
      Number.isFinite(
        getKeypointCoordinate(firstKeypoint, 'y')
      ),
    firstKeypointZFinite:
      Number.isFinite(
        getKeypointCoordinate(firstKeypoint, 'z')
      ),
    rawFirstKeypointKeys:
      Object.keys(firstKeypoint ?? {}).slice(0, 20),
    rawFirstKeypointName:
      typeof firstKeypoint?.name === 'string'
        ? firstKeypoint.name
        : null,
    rawFirstKeypointXFinite:
      Number.isFinite(
        getKeypointCoordinate(firstKeypoint, 'x')
      ),
    rawFirstKeypointYFinite:
      Number.isFinite(
        getKeypointCoordinate(firstKeypoint, 'y')
      ),
    rawFirstKeypointZFinite:
      Number.isFinite(
        getKeypointCoordinate(firstKeypoint, 'z')
      ),
    rawFirstKeypointScore:
      Number.isFinite(firstKeypoint?.score)
        ? firstKeypoint.score
        : null,
    rawFirstKeypointVisibility:
      Number.isFinite(firstKeypoint?.visibility)
        ? firstKeypoint.visibility
        : null,
    normalizedFirstKeypointKeys:
      Object.keys(firstNormalizedKeypoint ?? {}).slice(0, 20),
    normalizedFirstKeypointX:
      finiteOrNull(firstNormalizedKeypoint?.x),
    normalizedFirstKeypointY:
      finiteOrNull(firstNormalizedKeypoint?.y),
    normalizedFirstKeypointZ:
      finiteOrNull(firstNormalizedKeypoint?.z),
    normalizedFirstKeypointScore:
      finiteOrNull(firstNormalizedKeypoint?.score),
    normalizedFirstKeypointVisibility:
      finiteOrNull(firstNormalizedKeypoint?.visibility),
    coordinateUnits:
      normalizedPose?.coordinateUnits ??
      CANONICAL_COORDINATE_UNITS,
    availableKeypointNames:
      boundedNames(rawKeypoints),
    requiredLandmarkPresence:
      required.presence,
    requiredLandmarkScore:
      required.scores,
    requiredLandmarkCoordinatesFinite:
      required.coordinatesFinite,
    requiredLandmarkConfidenceFinite:
      required.confidenceFinite,
    requiredLandmarksValid:
      required.status.valid,
  }

  return {
    ...snapshot,
    pipelineStatus:
      getPosePipelineStatus({
        ...snapshot,
        minScore,
        detectorFrames,
      }),
  }
}

export function getLandmarkStatus({
  keypoints = [],
  scenarioId = 'CAL-01',
  minScore = 0.35,
}) {
  const required =
    getRequiredLandmarks(scenarioId)
  const visibility =
    getLandmarkVisibility(keypoints)
  const missing =
    required.filter((name) =>
      {
        const point =
          keypoints.find((item) =>
            item.name === name
          )

        return !Number.isFinite(point?.x) ||
          !Number.isFinite(point?.y) ||
          !Number.isFinite(visibility[name]) ||
          visibility[name] < minScore
      }
    )

  return {
    required,
    visibility,
    missing,
    valid:
      missing.length === 0,
    reason:
      getMissingLandmarkReason(missing),
  }
}

export function getMissingLandmarkReason(missing) {
  if (!missing.length) {
    return null
  }

  if (
    missing.includes('left_shoulder') ||
    missing.includes('right_shoulder')
  ) {
    return 'missing_shoulders'
  }

  if (
    missing.includes('left_elbow') ||
    missing.includes('left_wrist')
  ) {
    return 'missing_left_arm'
  }

  if (
    missing.includes('right_elbow') ||
    missing.includes('right_wrist')
  ) {
    return 'missing_right_arm'
  }

  return 'low_landmark_visibility'
}

export function getCalibrationReadiness({
  motionDebug,
  diagnostics,
  scenarioId = 'CAL-01',
}) {
  if (!diagnostics?.cameraReady) {
    return {
      ok: false,
      reason: 'camera_not_ready',
      message: 'Camera not ready',
    }
  }

  if (!diagnostics.poseModelReady) {
    return {
      ok: false,
      reason: 'pose_model_not_ready',
      message: 'Pose model not ready',
    }
  }

  if (!diagnostics.poseFramesReceived) {
    const reason =
      diagnostics.trackingInvalidReason ??
      'no_pose_frames'

    return {
      ok: false,
      reason,
      message:
        reason === 'no_pose_detected'
          ? 'Pose inference returned no person'
          : 'No pose frames yet',
    }
  }

  if (diagnostics.poseFrameStale) {
    return {
      ok: false,
      reason: 'pose_frame_stale',
      message: 'Pose frame is stale',
    }
  }

  if (!diagnostics.requiredLandmarksValid) {
    return {
      ok: false,
      reason:
        diagnostics.trackingInvalidReason ??
        'low_landmark_visibility',
      message:
        `Missing landmarks: ${(diagnostics.missingLandmarks ?? []).join(', ')}`,
    }
  }

  if (!motionDebug || motionDebug.trackingValid === false) {
    return {
      ok: false,
      reason:
        motionDebug?.rejectedReason ??
        'detector_not_processing',
      message: 'Detector is not producing valid tracking debug',
    }
  }

  if (scenarioId === 'CAL-01') {
    if (
      !motionDebug.leftInGuard &&
      !motionDebug.rightInGuard
    ) {
      return {
        ok: true,
        reason: 'guard_not_acquired',
        message: 'Tracking valid. Move both hands into guard.',
      }
    }

    if (!motionDebug.leftInGuard) {
      return {
        ok: true,
        reason: 'left_guard_not_acquired',
        message: 'Tracking valid. Move left hand into guard.',
      }
    }

    if (!motionDebug.rightInGuard) {
      return {
        ok: true,
        reason: 'right_guard_not_acquired',
        message: 'Tracking valid. Move right hand into guard.',
      }
    }
  }

  return {
    ok: true,
    reason: 'ready',
    message: 'Camera, pose, and tracking ready',
  }
}

export function isPoseStale(
  lastPoseFrameAt,
  now,
  staleMs = 1000
) {
  return Boolean(
    lastPoseFrameAt &&
    now - lastPoseFrameAt > staleMs
  )
}
