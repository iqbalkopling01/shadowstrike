import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  buildCalibrationReport,
  validateCalibrationReport,
} from '../calibrationExport'

describe('calibration export', () => {
  it('builds schema-safe local-only report', () => {
    const report =
      buildCalibrationReport({
        results: [],
        environment: {
          viewportWidth: 1280,
          viewportHeight: 720,
          userAgent: 'vitest',
          cameraWidth: 640,
          cameraHeight: 480,
          averagePoseFps: 24,
        },
      })

    expect(report.schemaVersion).toBe(1)
    expect(report.privacy.containsVideo).toBe(false)
    expect(report.privacy.containsImages).toBe(false)
    expect(report.privacy.containsRawCameraFrames).toBe(false)
    expect(report.privacy.localOnly).toBe(true)
    expect(report.environment).toMatchObject({
      cameraWidth: 640,
      cameraHeight: 480,
      averagePoseFps: 24,
    })
    expect(JSON.stringify(report)).not.toContain('base64')
  })

  it('validates exported report shape', () => {
    const report =
      buildCalibrationReport({
        results: [],
      })

    expect(validateCalibrationReport(report)).toBe(true)
    expect(validateCalibrationReport({})).toBe(false)
  })

  it('exports a bounded pipeline snapshot before any calibration scenario', () => {
    const report =
      buildCalibrationReport({
        results: [],
        pipelineDiagnostics: {
          initializationStage: 'normalizing_pose_result',
          failureStage: null,
          inferenceCallCount: 14,
          inferenceErrorCount: 0,
          lastInferenceError: null,
          rawPoseCount: 1,
          rawKeypointCount: 33,
          normalizedKeypointCount: 33,
          firstKeypointName: 'nose',
          firstKeypointScore: 0.92,
          firstKeypointXFinite: true,
          firstKeypointYFinite: true,
          rawFirstKeypointKeys: [
            'name',
            'position',
            'visibility',
          ],
          rawFirstKeypointName: 'nose',
          rawFirstKeypointXFinite: true,
          rawFirstKeypointYFinite: true,
          rawFirstKeypointZFinite: false,
          rawFirstKeypointScore: null,
          rawFirstKeypointVisibility: 0.92,
          normalizedFirstKeypointKeys: [
            'name',
            'x',
            'y',
            'z',
            'score',
            'visibility',
          ],
          normalizedFirstKeypointX: 10,
          normalizedFirstKeypointY: 20,
          normalizedFirstKeypointZ: null,
          normalizedFirstKeypointScore: 0.92,
          normalizedFirstKeypointVisibility: 0.92,
          coordinateUnits: 'video_pixels',
          availableKeypointNames: Array.from(
            { length: 45 },
            (_, index) => `joint_${index}`
          ),
          requiredLandmarkPresence: {
            left_shoulder: true,
          },
          requiredLandmarkScore: {
            left_shoulder: 0.91,
          },
          requiredLandmarkCoordinatesFinite: {
            left_shoulder: true,
          },
          requiredLandmarkConfidenceFinite: {
            left_shoulder: true,
          },
          poseFramesReceived: 14,
          detectorFramesProcessed: 14,
          videoWidth: 640,
          videoHeight: 480,
          poseModelReady: true,
          poseLoopRunning: true,
          pipelineStatus: 'normalized_pose_valid',
          rawCameraFrame: 'must-not-export',
          rawPose: [{ keypoints: [] }],
          video: 'must-not-export-video',
        },
      })

    expect(report.scenarioResults).toEqual([])
    expect(report.pipelineDiagnosticSnapshot).toMatchObject({
      pipelineStage: 'normalizing_pose_result',
      inferenceCalls: 14,
      rawPoseCount: 1,
      rawKeypointCount: 33,
      normalizedKeypointCount: 33,
      videoSize: {
        width: 640,
        height: 480,
      },
      rawFirstKeypointName: 'nose',
      normalizedFirstKeypointX: 10,
      coordinateUnits: 'video_pixels',
    })
    expect(
      report.pipelineDiagnosticSnapshot.availableKeypointNames
    ).toHaveLength(40)
    expect(JSON.stringify(report)).not.toContain('rawCameraFrame')
    expect(JSON.stringify(report)).not.toContain('must-not-export')
    expect(
      report.pipelineDiagnosticSnapshot
    ).not.toHaveProperty('rawPose')
    expect(JSON.stringify(report)).not.toContain('must-not-export-video')
    expect(JSON.stringify(report)).not.toContain('NaN')
  })
})
