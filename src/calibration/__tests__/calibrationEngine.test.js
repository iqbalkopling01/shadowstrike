import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  CALIBRATION_SCENARIOS,
} from '../calibrationScenarios'

import {
  collectCalibrationEvent,
  collectCalibrationSample,
  createCalibrationSession,
  createRepetitionCapture,
  evaluateCalibrationRepetition,
} from '../calibrationEngine'

function debugSample(overrides = {}) {
  return {
    trackingValid: true,
    leftInGuard: true,
    rightInGuard: true,
    leftElbowAngle: 95,
    rightElbowAngle: 96,
    leftWristVelocity: 0.3,
    rightWristVelocity: 0.28,
    leftExtensionRatio: 0.72,
    rightExtensionRatio: 0.74,
    leftForwardDisplacement: 0,
    rightForwardDisplacement: 0,
    leftLateralRatio: 0,
    rightLateralRatio: 0,
    torsoRotation: 0,
    leftRejectReason: null,
    rightRejectReason: null,
    ...overrides,
  }
}

function captureFor(
  scenarioId,
  events = [],
  samples = [
    debugSample(),
  ]
) {
  const scenario =
    CALIBRATION_SCENARIOS.find((item) => item.id === scenarioId)
  const capture =
    createRepetitionCapture(
      scenario,
      1,
      1000
    )

  samples.forEach((sample, index) => {
    collectCalibrationSample(
      capture,
      sample,
      1000 + index * 100
    )
  })

  events.forEach((event, index) => {
    collectCalibrationEvent(
      capture,
      event,
      1500 + index * 100
    )
  })

  return {
    scenario,
    capture,
  }
}

describe('calibration engine', () => {
  it('creates a local calibration session with scenarios', () => {
    const session =
      createCalibrationSession()

    expect(session.sessionId).toContain('cal-')
    expect(session.scenarios).toHaveLength(20)
    expect(session.results).toEqual([])
  })

  it('passes expected jab versus detected jab', () => {
    const {
      scenario,
      capture,
    } =
      captureFor(
        'CAL-07',
        [
          {
            type: 'jab',
            confidence: 0.8,
          },
        ]
      )

    const result =
      evaluateCalibrationRepetition(
        scenario,
        capture,
        2400
      )

    expect(result.finalResult).toBe('PASS')
    expect(result.detectedActions).toEqual(['jab'])
  })

  it('classifies expected zero versus detected jab as false positive', () => {
    const {
      scenario,
      capture,
    } =
      captureFor(
        'CAL-02',
        [
          {
            type: 'jab',
          },
        ],
        [
          debugSample({
            leftRejectReason: 'horizontal_swing',
          }),
        ]
      )

    const result =
      evaluateCalibrationRepetition(
        scenario,
        capture,
        2400
      )

    expect(result.finalResult).toBe('FAIL_FALSE_POSITIVE')
  })

  it('classifies missing jab as false negative', () => {
    const {
      scenario,
      capture,
    } =
      captureFor('CAL-07')

    const result =
      evaluateCalibrationRepetition(
        scenario,
        capture,
        2400
      )

    expect(result.finalResult).toBe('FAIL_FALSE_NEGATIVE')
  })

  it('classifies duplicate actions', () => {
    const {
      scenario,
      capture,
    } =
      captureFor(
        'CAL-07',
        [
          {
            type: 'jab',
          },
          {
            type: 'jab',
          },
        ]
      )

    const result =
      evaluateCalibrationRepetition(
        scenario,
        capture,
        2400
      )

    expect(result.finalResult).toBe('FAIL_DUPLICATE')
    expect(result.duplicateActionCount).toBe(1)
  })

  it('classifies wrong action', () => {
    const {
      scenario,
      capture,
    } =
      captureFor(
        'CAL-07',
        [
          {
            type: 'cross',
          },
        ]
      )

    const result =
      evaluateCalibrationRepetition(
        scenario,
        capture,
        2400
      )

    expect(result.finalResult).toBe('FAIL_WRONG_ACTION')
  })

  it('classifies low tracking as tracking failure', () => {
    const {
      scenario,
      capture,
    } =
      captureFor(
        'CAL-07',
        [],
        [
          debugSample({
            trackingValid: false,
          }),
          debugSample({
            trackingValid: false,
          }),
        ]
      )

    const result =
      evaluateCalibrationRepetition(
        scenario,
        capture,
        2400
      )

    expect(result.finalResult).toBe('FAIL_TRACKING')
  })

  it('tracks metrics and reject reasons per repetition', () => {
    const {
      scenario,
      capture,
    } =
      captureFor(
        'CAL-10',
        [],
        [
          debugSample({
            leftRejectReason: 'no_retraction',
            leftWristVelocity: 2.2,
            leftElbowAngle: 142,
            leftExtensionRatio: 1.2,
            leftForwardDisplacement: 0.4,
            leftLateralRatio: 0.2,
            torsoRotation: 0.04,
          }),
        ]
      )

    const result =
      evaluateCalibrationRepetition(
        scenario,
        capture,
        2400
      )

    expect(result.leftRejectReason).toBe('no_retraction')
    expect(result.peakLeftWristSpeed).toBe(2.2)
    expect(result.peakLeftElbowAngle).toBe(142)
    expect(result.peakLeftExtensionRatio).toBe(1.2)
  })

  it('keeps repetitions separated by capture object', () => {
    const first =
      captureFor(
        'CAL-07',
        [
          {
            type: 'jab',
          },
        ]
      )
    const second =
      captureFor('CAL-07')

    const firstResult =
      evaluateCalibrationRepetition(
        first.scenario,
        first.capture,
        2400
      )
    const secondResult =
      evaluateCalibrationRepetition(
        second.scenario,
        second.capture,
        2400
      )

    expect(firstResult.finalResult).toBe('PASS')
    expect(secondResult.finalResult).toBe('FAIL_FALSE_NEGATIVE')
  })
})
