export function median(values) {
  const sorted =
    values
      .filter((value) => Number.isFinite(value))
      .toSorted((first, second) => first - second)

  if (!sorted.length) {
    return null
  }

  const middle =
    Math.floor(sorted.length / 2)

  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2
}

export function percentile(
  values,
  percentileValue
) {
  const sorted =
    values
      .filter((value) => Number.isFinite(value))
      .toSorted((first, second) => first - second)

  if (!sorted.length) {
    return null
  }

  const index =
    (sorted.length - 1) * percentileValue
  const lower =
    Math.floor(index)
  const upper =
    Math.ceil(index)
  const weight =
    index - lower

  return sorted[lower] * (1 - weight) + sorted[upper] * weight
}

export function countBy(
  items,
  selector
) {
  return items.reduce((counts, item) => {
    const key =
      selector(item)

    if (!key) {
      return counts
    }

    return {
      ...counts,
      [key]:
        (counts[key] ?? 0) + 1,
    }
  }, {})
}

export function summarizeCalibration(results) {
  const totalRepetitions =
    results.length
  const countResult = (result) =>
    results.filter((item) => item.finalResult === result).length

  const jabExpected =
    results.filter((result) =>
      result.expectedAction === 'jab' ||
      result.expectedSequence?.includes('jab')
    )
  const crossExpected =
    results.filter((result) =>
      result.expectedAction === 'cross' ||
      result.expectedSequence?.includes('cross')
    )
  const negativeExpected =
    results.filter((result) => result.expectedAction === 'none')

  const detectionRate = (
    subset,
    action
  ) => {
    if (!subset.length) {
      return null
    }

    const detected =
      subset.filter((result) =>
        result.detectedActions.includes(action)
      ).length

    return detected / subset.length
  }

  const negativeRejected =
    negativeExpected.filter((result) => !result.detectedActions.length)

  const rejectCounts =
    countBy(
      results,
      (result) =>
        result.leftRejectReason ||
        result.rightRejectReason
    )

  const mostCommonRejectReason =
    Object.entries(rejectCounts)
      .toSorted((first, second) => second[1] - first[1])[0]?.[0] ?? null

  return {
    totalScenarios:
      new Set(results.map((result) => result.scenarioId)).size,
    totalRepetitions,
    passed: countResult('PASS'),
    falsePositives: countResult('FAIL_FALSE_POSITIVE'),
    falseNegatives: countResult('FAIL_FALSE_NEGATIVE'),
    duplicates: countResult('FAIL_DUPLICATE'),
    wrongActions: countResult('FAIL_WRONG_ACTION'),
    trackingFailures: countResult('FAIL_TRACKING'),
    inconclusive: countResult('INCONCLUSIVE'),
    jabDetectionRate:
      detectionRate(
        jabExpected,
        'jab'
      ),
    crossDetectionRate:
      detectionRate(
        crossExpected,
        'cross'
      ),
    negativeMovementRejectionRate:
      negativeExpected.length
        ? negativeRejected.length / negativeExpected.length
        : null,
    averageEventLatency:
      median(results.map((result) => result.actionLatencyMs)),
    mostCommonRejectReason,
    medianGuardAcquisitionMs:
      median(results.map((result) => result.guardAcquisitionMs)),
    medianJabSpeed:
      median(
        results
          .filter((result) => result.detectedActions.includes('jab'))
          .map((result) => result.peakLeftWristSpeed)
      ),
    medianCrossSpeed:
      median(
        results
          .filter((result) => result.detectedActions.includes('cross'))
          .map((result) => result.peakRightWristSpeed)
      ),
    medianCrossTorsoRotation:
      median(
        results
          .filter((result) => result.detectedActions.includes('cross'))
          .map((result) => Math.abs(result.peakTorsoRotation))
      ),
  }
}

export function buildThresholdRecommendations(
  results,
  currentThresholds
) {
  const recommendations = []
  const validTracking =
    results.filter((result) => result.trackingValidPercentage >= 0.75)

  const normalJabFailures =
    validTracking.filter((result) =>
      result.scenarioId === 'CAL-07' &&
      result.finalResult === 'FAIL_FALSE_NEGATIVE'
    )

  if (normalJabFailures.length >= 3) {
    recommendations.push({
      constant: 'MOTION_THRESHOLDS.PUNCH.MIN_WRIST_SPEED',
      currentValue: currentThresholds.PUNCH.MIN_WRIST_SPEED,
      recommendedRange: [
        null,
        currentThresholds.PUNCH.MIN_WRIST_SPEED,
      ],
      confidence: 'medium',
      reason: 'Normal jab repetitions produced false negatives. Review peak wrist speeds before lowering threshold.',
      supportingScenarios: ['CAL-07'],
    })
  }

  const horizontalFalsePositives =
    validTracking.filter((result) =>
      ['CAL-02', 'CAL-03'].includes(result.scenarioId) &&
      result.finalResult === 'FAIL_FALSE_POSITIVE'
    )

  if (horizontalFalsePositives.length) {
    recommendations.push({
      constant: 'MOTION_THRESHOLDS.DIRECTION.MAX_HORIZONTAL_TRAVEL',
      currentValue: currentThresholds.DIRECTION.MAX_HORIZONTAL_TRAVEL,
      recommendedRange: [
        0,
        currentThresholds.DIRECTION.MAX_HORIZONTAL_TRAVEL,
      ],
      confidence:
        horizontalFalsePositives.length >= 3
          ? 'medium'
          : 'low',
      reason: 'Horizontal wave generated punch events. Tighten lateral travel rejection rather than lowering velocity.',
      supportingScenarios: ['CAL-02', 'CAL-03'],
    })
  }

  const crossNoRotationFalsePositives =
    validTracking.filter((result) =>
      result.scenarioId === 'CAL-13' &&
      result.finalResult === 'FAIL_FALSE_POSITIVE'
    )

  if (crossNoRotationFalsePositives.length) {
    recommendations.push({
      constant: 'MOTION_THRESHOLDS.CROSS.MIN_TORSO_ROTATION',
      currentValue: currentThresholds.CROSS.MIN_TORSO_ROTATION,
      recommendedRange: [
        currentThresholds.CROSS.MIN_TORSO_ROTATION,
        null,
      ],
      confidence:
        crossNoRotationFalsePositives.length >= 3
          ? 'medium'
          : 'low',
      reason: 'Cross without torso rotation generated cross events. Increase rotation separation after comparing CAL-13 and CAL-14.',
      supportingScenarios: ['CAL-13', 'CAL-14'],
    })
  }

  const guardFailures =
    validTracking.filter((result) =>
      result.scenarioId === 'CAL-01' &&
      result.leftGuardPercentage < 0.7 &&
      result.rightGuardPercentage < 0.7
    )

  if (guardFailures.length) {
    recommendations.push({
      constant: 'MOTION_THRESHOLDS.GUARD',
      currentValue: currentThresholds.GUARD,
      recommendedRange: null,
      confidence: 'low',
      reason: 'Guard hold did not acquire stable guard. Inspect wrist distance, elbow angle, and speed distributions before changing guard thresholds.',
      supportingScenarios: ['CAL-01'],
    })
  }

  return recommendations
}
