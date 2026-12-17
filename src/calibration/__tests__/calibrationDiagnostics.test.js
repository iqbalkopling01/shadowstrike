import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  buildPoseDiagnosticSnapshot,
  formatMetric,
  getCameraErrorReason,
  getCameraReady,
  getCalibrationReadiness,
  getCombatEnabled,
  getLandmarkStatus,
  getPipelineErrorReason,
  getTrackingEnabled,
  isPoseStale,
  POSE_PIPELINE_STATUSES,
} from '../calibrationDiagnostics'

import {
  normalizePoseResult,
} from '../../pose/poseAdapter'

function point(
  name,
  score = 0.99
) {
  return {
    name,
    x: 0,
    y: 0,
    z: 0,
    score,
  }
}

const upperBody =
  [
    'left_shoulder',
    'right_shoulder',
    'left_elbow',
    'right_elbow',
    'left_wrist',
    'right_wrist',
  ].map((name) => point(name))

function snapshotFor(keypoints, options = {}) {
  const poseResult =
    options.poseResult ?? [{ keypoints }]
  const normalizedPose =
    options.normalizedPose ??
    normalizePoseResult(poseResult)

  return buildPoseDiagnosticSnapshot({
    poseResult,
    normalizedPose,
    detectorFrames:
      options.detectorFrames ?? 1,
  })
}

describe('calibration diagnostics', () => {
  it('keeps tracking enabled during calibration when game is not playing', () => {
    expect(
      getTrackingEnabled({
        gameState: 'menu',
        calibrationModeActive: true,
      })
    ).toBe(true)
  })

  it('disables combat during calibration', () => {
    expect(
      getCombatEnabled({
        gameState: 'playing',
        calibrationModeActive: true,
      })
    ).toBe(false)
  })

  it('keeps CAL-01 valid without hip landmarks', () => {
    const status =
      getLandmarkStatus({
        keypoints: upperBody,
        scenarioId: 'CAL-01',
      })

    expect(status.valid).toBe(true)
    expect(status.missing).toEqual([])
  })

  it('requires hips for torso rotation scenarios', () => {
    const status =
      getLandmarkStatus({
        keypoints: upperBody,
        scenarioId: 'CAL-14',
      })

    expect(status.valid).toBe(false)
    expect(status.missing).toEqual([
      'left_hip',
      'right_hip',
    ])
  })

  it('reports missing wrist with a specific reason', () => {
    const status =
      getLandmarkStatus({
        keypoints:
          upperBody.filter((item) => item.name !== 'left_wrist'),
        scenarioId: 'CAL-01',
      })

    expect(status.valid).toBe(false)
    expect(status.reason).toBe('missing_left_arm')
  })

  it('stores missing visibility as null, not NaN', () => {
    const status =
      getLandmarkStatus({
        keypoints: [],
        scenarioId: 'CAL-01',
      })

    expect(status.visibility.left_wrist).toBeNull()
    expect(Number.isNaN(status.visibility.left_wrist)).toBe(false)
  })

  it('formats missing metrics as N/A', () => {
    expect(formatMetric(undefined)).toBe('N/A')
    expect(formatMetric(null)).toBe('N/A')
    expect(formatMetric(Number.NaN)).toBe('N/A')
    expect(formatMetric(0.82)).toBe('0.82')
  })

  it('keeps cameraReady separate from tracking validity', () => {
    expect(
      getCameraReady({
        streamActive: true,
        videoElementAvailable: true,
        metadataLoaded: true,
        videoReadyState: 2,
        videoWidth: 640,
        videoHeight: 480,
      })
    ).toBe(true)
  })

  it('does not mark camera ready when video dimensions are zero', () => {
    expect(
      getCameraReady({
        streamActive: true,
        videoElementAvailable: true,
        metadataLoaded: true,
        videoReadyState: 2,
        videoWidth: 0,
        videoHeight: 0,
      })
    ).toBe(false)
  })

  it('maps getUserMedia failures to safe reasons', () => {
    expect(
      getCameraErrorReason({
        name: 'NotAllowedError',
      })
    ).toBe('camera_permission_denied')
    expect(
      getCameraErrorReason({
        name: 'NotFoundError',
      })
    ).toBe('camera_not_found')
    expect(
      getCameraErrorReason({
        name: 'NotReadableError',
      })
    ).toBe('camera_in_use')
  })

  it('keeps pipeline failures separate from camera failures', () => {
    expect(
      getPipelineErrorReason(
        new Error('model failed'),
        'initializing_pose_model'
      )
    ).toBe('pose_model_init_failed')
    expect(
      getPipelineErrorReason(
        new Error('inference failed'),
        'running_inference'
      )
    ).toBe('pose_inference_failed')
    expect(
      getPipelineErrorReason(
        { name: 'NotAllowedError' },
        'requesting_camera'
      )
    ).toBe('camera_permission_denied')
  })

  it('reports guard not acquired separately from tracking invalid', () => {
    const readiness =
      getCalibrationReadiness({
        scenarioId: 'CAL-01',
        diagnostics: {
          cameraReady: true,
          poseModelReady: true,
          poseFramesReceived: 10,
          poseFrameStale: false,
          requiredLandmarksValid: true,
        },
        motionDebug: {
          trackingValid: true,
          leftInGuard: false,
          rightInGuard: false,
        },
      })

    expect(readiness.ok).toBe(true)
    expect(readiness.reason).toBe('guard_not_acquired')
  })

  it('reports stale pose timestamp', () => {
    expect(
      isPoseStale(
        1000,
        2300,
        1000
      )
    ).toBe(true)

    const readiness =
      getCalibrationReadiness({
        diagnostics: {
          cameraReady: true,
          poseModelReady: true,
          poseFramesReceived: 2,
          poseFrameStale: true,
          requiredLandmarksValid: true,
        },
        motionDebug: {
          trackingValid: true,
        },
      })

    expect(readiness.reason).toBe('pose_frame_stale')
  })

  it('surfaces a specific empty-pose reason before detector readiness', () => {
    const readiness =
      getCalibrationReadiness({
        diagnostics: {
          cameraReady: true,
          poseModelReady: true,
          poseFramesReceived: 0,
          trackingInvalidReason: 'no_pose_detected',
        },
      })

    expect(readiness.reason).toBe('no_pose_detected')
    expect(readiness.message).toBe(
      'Pose inference returned no person'
    )
  })

  it('distinguishes an empty Pose[] from a pose without keypoints', () => {
    const empty =
      snapshotFor([], {
        poseResult: [],
      })
    const noKeypoints =
      snapshotFor([], {
        poseResult: [{}],
      })

    expect(empty.pipelineStatus).toBe(
      POSE_PIPELINE_STATUSES.NO_POSE_DETECTED
    )
    expect(noKeypoints.pipelineStatus).toBe(
      POSE_PIPELINE_STATUSES.POSE_HAS_NO_KEYPOINTS
    )
  })

  it('reports unmapped keypoint names without producing NaN', () => {
    const snapshot =
      snapshotFor([
        {
          name: 'unrecognized_joint',
          x: 1,
          y: 2,
          score: 0.9,
        },
      ])

    expect(snapshot.pipelineStatus).toBe(
      POSE_PIPELINE_STATUSES.KEYPOINT_NAMES_UNMAPPED
    )
    expect(snapshot.availableKeypointNames).toEqual([
      'unrecognized_joint',
    ])
    expect(JSON.stringify(snapshot)).not.toContain('NaN')
  })

  it('reports missing scores separately from landmark names', () => {
    const snapshot =
      snapshotFor(
        upperBody.map(({ name }) => ({
          name,
          x: 1,
          y: 2,
        }))
      )

    expect(snapshot.pipelineStatus).toBe(
      POSE_PIPELINE_STATUSES.KEYPOINT_SCORES_MISSING
    )
    expect(snapshot.requiredLandmarkScore.left_shoulder).toBeNull()
  })

  it('reports missing coordinates before confidence checks', () => {
    const snapshot =
      snapshotFor(
        upperBody.map((item) => ({
          ...item,
          x: null,
          y: null,
        }))
      )

    expect(snapshot.pipelineStatus).toBe(
      POSE_PIPELINE_STATUSES.KEYPOINT_COORDINATES_MISSING
    )
    expect(
      snapshot.requiredLandmarkCoordinatesFinite.left_shoulder
    ).toBe(false)
    expect(
      snapshot.requiredLandmarkConfidenceFinite.left_shoulder
    ).toBe(true)
  })

  it('reports required landmarks below the minimum score', () => {
    const snapshot =
      snapshotFor(
        upperBody.map((item) => ({
          ...item,
          score: 0.2,
        }))
      )

    expect(snapshot.pipelineStatus).toBe(
      POSE_PIPELINE_STATUSES.REQUIRED_KEYPOINTS_LOW_SCORE
    )
  })

  it('marks valid shoulders, elbows, and wrists as a normalized pose', () => {
    const snapshot =
      snapshotFor(upperBody)

    expect(snapshot.requiredLandmarksValid).toBe(true)
    expect(snapshot.requiredLandmarkPresence).toMatchObject({
      left_shoulder: true,
      right_elbow: true,
      left_wrist: true,
      right_wrist: true,
    })
    expect(snapshot.pipelineStatus).toBe(
      POSE_PIPELINE_STATUSES.NORMALIZED_POSE_VALID
    )
  })

  it('records bounded raw and canonical schema metadata', () => {
    const poseResult = [
      {
        keypoints: [
          {
            name: 'nose',
            position: {
              x: 320,
              y: 240,
              z: -4,
            },
            visibility: 0.9,
          },
          ...upperBody,
        ],
      },
    ]
    const snapshot =
      buildPoseDiagnosticSnapshot({
        poseResult,
        normalizedPose:
          normalizePoseResult(poseResult),
        detectorFrames: 1,
      })

    expect(snapshot).toMatchObject({
      rawFirstKeypointKeys: [
        'name',
        'position',
        'visibility',
      ],
      rawFirstKeypointName: 'nose',
      rawFirstKeypointXFinite: true,
      rawFirstKeypointYFinite: true,
      rawFirstKeypointZFinite: true,
      rawFirstKeypointScore: null,
      rawFirstKeypointVisibility: 0.9,
      normalizedFirstKeypointX: 320,
      normalizedFirstKeypointY: 240,
      normalizedFirstKeypointZ: -4,
      normalizedFirstKeypointScore: 0.9,
      normalizedFirstKeypointVisibility: 0.9,
      coordinateUnits: 'video_pixels',
    })
    expect(JSON.stringify(snapshot)).not.toContain('NaN')
  })

  it('reports a valid pose that was not forwarded to the detector', () => {
    const snapshot =
      snapshotFor(upperBody, {
        detectorFrames: 0,
      })

    expect(snapshot.pipelineStatus).toBe(
      POSE_PIPELINE_STATUSES.DETECTOR_NOT_RECEIVING_POSE
    )
  })
})
