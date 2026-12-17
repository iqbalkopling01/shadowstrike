import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  buildThresholdRecommendations,
  median,
  percentile,
  summarizeCalibration,
} from '../calibrationStatistics'

import {
  MOTION_THRESHOLDS,
} from '../../store/constants'

const baseResult = {
  scenarioId: 'CAL-07',
  expectedAction: 'jab',
  expectedSequence: null,
  detectedActions: ['jab'],
  finalResult: 'PASS',
  trackingValidPercentage: 1,
  leftGuardPercentage: 1,
  rightGuardPercentage: 1,
  peakLeftWristSpeed: 2,
  peakRightWristSpeed: 0.5,
  peakTorsoRotation: 0.02,
  guardAcquisitionMs: 200,
  actionLatencyMs: 700,
}

describe('calibration statistics', () => {
  it('calculates median', () => {
    expect(
      median([
        3,
        1,
        2,
      ])
    ).toBe(2)
    expect(
      median([
        1,
        3,
      ])
    ).toBe(2)
  })

  it('calculates percentile', () => {
    expect(
      percentile(
        [
          0,
          10,
          20,
        ],
        0.5
      )
    ).toBe(10)
  })

  it('summarizes session results', () => {
    const summary =
      summarizeCalibration([
        baseResult,
        {
          ...baseResult,
          scenarioId: 'CAL-02',
          expectedAction: 'none',
          detectedActions: [],
        },
        {
          ...baseResult,
          scenarioId: 'CAL-14',
          expectedAction: 'cross',
          detectedActions: ['cross'],
          peakRightWristSpeed: 2.3,
          peakTorsoRotation: 0.08,
        },
      ])

    expect(summary.totalScenarios).toBe(3)
    expect(summary.passed).toBe(3)
    expect(summary.jabDetectionRate).toBe(1)
    expect(summary.crossDetectionRate).toBe(1)
    expect(summary.negativeMovementRejectionRate).toBe(1)
    expect(summary.medianJabSpeed).toBe(2)
  })

  it('creates low or medium confidence recommendations from data', () => {
    const recommendations =
      buildThresholdRecommendations(
        [
          {
            ...baseResult,
            scenarioId: 'CAL-02',
            expectedAction: 'none',
            detectedActions: ['jab'],
            finalResult: 'FAIL_FALSE_POSITIVE',
          },
        ],
        MOTION_THRESHOLDS
      )

    expect(recommendations[0].constant).toBe(
      'MOTION_THRESHOLDS.DIRECTION.MAX_HORIZONTAL_TRAVEL'
    )
    expect(recommendations[0].confidence).toBe('low')
  })

  it('keeps recommendation list empty for insufficient clean data', () => {
    const recommendations =
      buildThresholdRecommendations(
        [
          {
            ...baseResult,
            trackingValidPercentage: 0.2,
            finalResult: 'FAIL_FALSE_POSITIVE',
          },
        ],
        MOTION_THRESHOLDS
      )

    expect(recommendations).toEqual([])
  })
})
