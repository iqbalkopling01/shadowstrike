import {
  CALIBRATION_SCENARIOS,
} from './calibrationScenarios'

export const CALIBRATION_RESULTS = {
  PASS: 'PASS',
  FALSE_POSITIVE: 'FAIL_FALSE_POSITIVE',
  FALSE_NEGATIVE: 'FAIL_FALSE_NEGATIVE',
  DUPLICATE: 'FAIL_DUPLICATE',
  WRONG_ACTION: 'FAIL_WRONG_ACTION',
  TRACKING: 'FAIL_TRACKING',
  INCONCLUSIVE: 'INCONCLUSIVE',
}

const PUNCH_ACTIONS = [
  'jab',
  'cross',
]

function maxMetric(
  samples,
  key,
  absolute = false
) {
  const values =
    samples
      .map((sample) => sample[key])
      .filter((value) => Number.isFinite(value))
      .map((value) => absolute ? Math.abs(value) : value)

  return values.length
    ? Math.max(...values)
    : null
}

function minMetric(
  samples,
  key
) {
  const values =
    samples
      .map((sample) => sample[key])
      .filter((value) => Number.isFinite(value))

  return values.length
    ? Math.min(...values)
    : null
}

function percentTrue(
  samples,
  key
) {
  if (!samples.length) {
    return 0
  }

  return samples.filter((sample) => Boolean(sample[key])).length / samples.length
}

function firstReject(
  samples,
  key
) {
  return samples.find((sample) => sample[key])?.[key] ?? null
}

export function createCalibrationSession() {
  return {
    sessionId:
      `cal-${Date.now()}-${Math.random().toString(16).slice(2)}`,
    createdAt:
      new Date().toISOString(),
    scenarios:
      CALIBRATION_SCENARIOS,
    results: [],
  }
}

export function createRepetitionCapture(
  scenario,
  repetition,
  startedAt = performance.now()
) {
  return {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    repetition,
    expectedAction: scenario.expectedAction,
    expectedSequence: scenario.expectedSequence ?? null,
    startedAt,
    samples: [],
    events: [],
  }
}

export function collectCalibrationSample(
  capture,
  motionDebug,
  timestamp = performance.now()
) {
  if (!motionDebug) {
    capture.samples.push({
      timestamp,
      trackingValid: false,
    })
    return capture
  }

  capture.samples.push({
    timestamp,
    trackingValid: motionDebug.trackingValid !== false,
    leftInGuard: motionDebug.leftInGuard,
    rightInGuard: motionDebug.rightInGuard,
    leftElbowAngle: motionDebug.leftElbowAngle,
    rightElbowAngle: motionDebug.rightElbowAngle,
    leftWristSpeed: motionDebug.leftWristVelocity,
    rightWristSpeed: motionDebug.rightWristVelocity,
    leftExtensionRatio: motionDebug.leftExtensionRatio,
    rightExtensionRatio: motionDebug.rightExtensionRatio,
    leftForwardDisplacement: motionDebug.leftForwardDisplacement,
    rightForwardDisplacement: motionDebug.rightForwardDisplacement,
    leftLateralRatio: motionDebug.leftLateralRatio,
    rightLateralRatio: motionDebug.rightLateralRatio,
    torsoRotation: motionDebug.torsoRotation,
    leftRejectReason: motionDebug.leftRejectReason,
    rightRejectReason: motionDebug.rightRejectReason,
  })

  return capture
}

export function collectCalibrationEvent(
  capture,
  event,
  timestamp = performance.now()
) {
  if (!event) {
    return capture
  }

  capture.events.push({
    type: event.type,
    timestamp,
    confidence: event.confidence ?? null,
    hand: event.hand ?? null,
    metrics: event.metrics ?? null,
  })

  return capture
}

export function evaluateCalibrationRepetition(
  scenario,
  capture,
  endedAt = performance.now()
) {
  const samples =
    capture.samples
  const actions =
    capture.events
      .map((event) => event.type)
      .filter((type) => PUNCH_ACTIONS.includes(type))
  const trackingValidPercentage =
    samples.length
      ? samples.filter((sample) => sample.trackingValid).length / samples.length
      : 0

  const expectedCount =
    scenario.expectedCount ??
    (
      scenario.expectedAction === 'none'
        ? 0
        : scenario.expectedSequence?.length ?? 1
    )

  const expectedSequence =
    scenario.expectedSequence ??
    (
      scenario.expectedAction === 'combo'
        ? []
        : scenario.expectedAction === 'none'
          ? []
          : [scenario.expectedAction]
    )

  let finalResult =
    CALIBRATION_RESULTS.PASS

  if (trackingValidPercentage < 0.55) {
    finalResult =
      CALIBRATION_RESULTS.TRACKING
  } else if (scenario.expectedAction === 'none') {
    finalResult =
      actions.length
        ? CALIBRATION_RESULTS.FALSE_POSITIVE
        : CALIBRATION_RESULTS.PASS
  } else if (actions.length > expectedCount) {
    finalResult =
      CALIBRATION_RESULTS.DUPLICATE
  } else if (
    expectedSequence.length &&
    actions.some((action, index) => action !== expectedSequence[index])
  ) {
    finalResult =
      CALIBRATION_RESULTS.WRONG_ACTION
  } else if (actions.length < expectedCount) {
    finalResult =
      scenario.allowInconclusive
        ? CALIBRATION_RESULTS.INCONCLUSIVE
        : CALIBRATION_RESULTS.FALSE_NEGATIVE
  }

  const firstAction =
    capture.events.find((event) => PUNCH_ACTIONS.includes(event.type))

  return {
    scenarioId: scenario.id,
    scenarioTitle: scenario.title,
    repetition: capture.repetition,
    startedAt: capture.startedAt,
    endedAt,
    expectedAction: scenario.expectedAction,
    expectedSequence: scenario.expectedSequence ?? null,
    detectedActions: actions,
    duplicateActionCount:
      Math.max(
        0,
        actions.length - expectedCount
      ),
    leftRejectReason:
      firstReject(
        samples,
        'leftRejectReason'
      ),
    rightRejectReason:
      firstReject(
        samples,
        'rightRejectReason'
      ),
    trackingValidPercentage,
    leftGuardPercentage:
      percentTrue(
        samples,
        'leftInGuard'
      ),
    rightGuardPercentage:
      percentTrue(
        samples,
        'rightInGuard'
      ),
    peakLeftWristSpeed:
      maxMetric(
        samples,
        'leftWristSpeed'
      ),
    peakRightWristSpeed:
      maxMetric(
        samples,
        'rightWristSpeed'
      ),
    peakLeftElbowAngle:
      maxMetric(
        samples,
        'leftElbowAngle'
      ),
    peakRightElbowAngle:
      maxMetric(
        samples,
        'rightElbowAngle'
      ),
    minimumLeftElbowAngle:
      minMetric(
        samples,
        'leftElbowAngle'
      ),
    minimumRightElbowAngle:
      minMetric(
        samples,
        'rightElbowAngle'
      ),
    peakLeftExtensionRatio:
      maxMetric(
        samples,
        'leftExtensionRatio'
      ),
    peakRightExtensionRatio:
      maxMetric(
        samples,
        'rightExtensionRatio'
      ),
    peakForwardDisplacement:
      Math.max(
        maxMetric(
          samples,
          'leftForwardDisplacement',
          true
        ) ?? 0,
        maxMetric(
          samples,
          'rightForwardDisplacement',
          true
        ) ?? 0
      ),
    peakLateralRatio:
      Math.max(
        maxMetric(
          samples,
          'leftLateralRatio'
        ) ?? 0,
        maxMetric(
          samples,
          'rightLateralRatio'
        ) ?? 0
      ),
    peakVerticalRatio: null,
    peakTorsoRotation:
      maxMetric(
        samples,
        'torsoRotation',
        true
      ),
    guardAcquisitionMs:
      getGuardAcquisitionMs(samples),
    retractionDurationMs:
      firstAction?.metrics?.duration ?? null,
    actionLatencyMs:
      firstAction
        ? firstAction.timestamp - capture.startedAt
        : null,
    finalResult,
    notes: null,
  }
}

function getGuardAcquisitionMs(samples) {
  const first =
    samples[0]
  const guardSample =
    samples.find((sample) =>
      sample.leftInGuard &&
      sample.rightInGuard
    )

  if (
    !first ||
    !guardSample
  ) {
    return null
  }

  return guardSample.timestamp - first.timestamp
}
