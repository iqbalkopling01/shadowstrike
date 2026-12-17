import {
  MOTION_THRESHOLDS,
} from '../store/constants'

import {
  buildThresholdRecommendations,
  summarizeCalibration,
} from './calibrationStatistics'

export const CALIBRATION_SCHEMA_VERSION = 1

function finiteOrNull(value) {
  return Number.isFinite(value)
    ? value
    : null
}

function boundedNames(names) {
  return Array.isArray(names)
    ? names
        .filter((name) =>
          typeof name === 'string'
        )
        .slice(0, 40)
    : []
}

function boundedKeys(keys) {
  return Array.isArray(keys)
    ? keys
        .filter((key) =>
          typeof key === 'string'
        )
        .slice(0, 20)
    : []
}

export function buildPipelineDiagnosticExport(
  diagnostics
) {
  if (!diagnostics) {
    return null
  }

  return {
    pipelineStage:
      diagnostics.initializationStage ?? null,
    failureStage:
      diagnostics.failureStage ?? null,
    inferenceCalls:
      finiteOrNull(diagnostics.inferenceCallCount),
    inferenceErrors:
      finiteOrNull(diagnostics.inferenceErrorCount),
    lastInferenceError:
      diagnostics.lastInferenceError ?? null,
    rawPoseCount:
      finiteOrNull(diagnostics.rawPoseCount),
    rawKeypointCount:
      finiteOrNull(diagnostics.rawKeypointCount),
    normalizedKeypointCount:
      finiteOrNull(diagnostics.normalizedKeypointCount),
    firstKeypointName:
      diagnostics.firstKeypointName ?? null,
    firstKeypointScore:
      finiteOrNull(diagnostics.firstKeypointScore),
    firstKeypointXFinite:
      Boolean(diagnostics.firstKeypointXFinite),
    firstKeypointYFinite:
      Boolean(diagnostics.firstKeypointYFinite),
    firstKeypointZFinite:
      Boolean(diagnostics.firstKeypointZFinite),
    firstKeypointVisibility:
      finiteOrNull(diagnostics.firstKeypointVisibility),
    rawFirstKeypointKeys:
      boundedKeys(diagnostics.rawFirstKeypointKeys),
    rawFirstKeypointName:
      diagnostics.rawFirstKeypointName ?? null,
    rawFirstKeypointXFinite:
      Boolean(diagnostics.rawFirstKeypointXFinite),
    rawFirstKeypointYFinite:
      Boolean(diagnostics.rawFirstKeypointYFinite),
    rawFirstKeypointZFinite:
      Boolean(diagnostics.rawFirstKeypointZFinite),
    rawFirstKeypointScore:
      finiteOrNull(diagnostics.rawFirstKeypointScore),
    rawFirstKeypointVisibility:
      finiteOrNull(diagnostics.rawFirstKeypointVisibility),
    normalizedFirstKeypointKeys:
      boundedKeys(diagnostics.normalizedFirstKeypointKeys),
    normalizedFirstKeypointX:
      finiteOrNull(diagnostics.normalizedFirstKeypointX),
    normalizedFirstKeypointY:
      finiteOrNull(diagnostics.normalizedFirstKeypointY),
    normalizedFirstKeypointZ:
      finiteOrNull(diagnostics.normalizedFirstKeypointZ),
    normalizedFirstKeypointScore:
      finiteOrNull(diagnostics.normalizedFirstKeypointScore),
    normalizedFirstKeypointVisibility:
      finiteOrNull(diagnostics.normalizedFirstKeypointVisibility),
    coordinateUnits:
      diagnostics.coordinateUnits ?? null,
    availableKeypointNames:
      boundedNames(diagnostics.availableKeypointNames),
    requiredLandmarkPresence:
      diagnostics.requiredLandmarkPresence ?? {},
    requiredLandmarkScore:
      diagnostics.requiredLandmarkScore ?? {},
    requiredLandmarkCoordinatesFinite:
      diagnostics.requiredLandmarkCoordinatesFinite ?? {},
    requiredLandmarkConfidenceFinite:
      diagnostics.requiredLandmarkConfidenceFinite ?? {},
    poseFrames:
      finiteOrNull(diagnostics.poseFramesReceived),
    detectorFrames:
      finiteOrNull(diagnostics.detectorFramesProcessed),
    videoSize: {
      width:
        finiteOrNull(diagnostics.videoWidth),
      height:
        finiteOrNull(diagnostics.videoHeight),
    },
    poseModelReady:
      Boolean(diagnostics.poseModelReady),
    poseLoopRunning:
      Boolean(diagnostics.poseLoopRunning),
    pipelineStatus:
      diagnostics.pipelineStatus ?? null,
  }
}

export function buildCalibrationReport({
  appVersion = '0.0.0',
  results,
  environment = {},
  pipelineDiagnostics = null,
}) {
  const sessionSummary =
    summarizeCalibration(results)

  const thresholdRecommendations =
    buildThresholdRecommendations(
      results,
      MOTION_THRESHOLDS
    )

  return {
    schemaVersion: CALIBRATION_SCHEMA_VERSION,
    appVersion,
    createdAt:
      new Date().toISOString(),
    detectorConfig: {
      motionThresholds: MOTION_THRESHOLDS,
    },
    environment: {
      viewportWidth:
        environment.viewportWidth ?? null,
      viewportHeight:
        environment.viewportHeight ?? null,
      userAgent:
        environment.userAgent ?? null,
      cameraWidth:
        environment.cameraWidth ?? null,
      cameraHeight:
        environment.cameraHeight ?? null,
      averagePoseFps:
        environment.averagePoseFps ?? null,
    },
    pipelineDiagnosticSnapshot:
      buildPipelineDiagnosticExport(
        pipelineDiagnostics
      ),
    privacy: {
      containsVideo: false,
      containsImages: false,
      containsRawCameraFrames: false,
      localOnly: true,
      note: 'No video or image data included.',
    },
    sessionSummary,
    scenarioResults: results,
    thresholdRecommendations,
  }
}

export function validateCalibrationReport(report) {
  return Boolean(
    report &&
    report.schemaVersion === CALIBRATION_SCHEMA_VERSION &&
    report.privacy?.containsVideo === false &&
    report.privacy?.containsImages === false &&
    Array.isArray(report.scenarioResults)
  )
}

export function downloadCalibrationReport(report) {
  const blob =
    new Blob(
      [
        JSON.stringify(
          report,
          null,
          2
        ),
      ],
      {
        type: 'application/json',
      }
    )

  const url =
    URL.createObjectURL(blob)
  const link =
    document.createElement('a')

  link.href = url
  link.download =
    `shadowstrike-calibration-${report.createdAt.replaceAll(':', '-')}.json`
  link.click()

  URL.revokeObjectURL(url)
}
