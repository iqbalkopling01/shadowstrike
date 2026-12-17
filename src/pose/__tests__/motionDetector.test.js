import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  calculateDistance,
  calculateElbowAngle,
  createMotionDetector,
} from '../motionDetector'

import {
  createPose,
  guardFrames,
  horizontalWaveSequence,
  lowVisibilitySequence,
  noGuardJabSequence,
  noRetractionJabSequence,
  randomJitterSequence,
  runSequence,
  simultaneousThrustSequence,
  validCrossSequence,
  validJabSequence,
  verticalWaveSequence,
} from './motionFixtures'

function punchTypes(events) {
  return events
    .filter((event) =>
      event.type === 'jab' ||
      event.type === 'cross'
    )
    .map((event) => event.type)
}

function run(sequence, options) {
  const detector =
    createMotionDetector()

  const events =
    runSequence(
      detector,
      sequence,
      options
    )

  return {
    detector,
    events,
    punches: punchTypes(events),
    debug: detector.getDebug(),
  }
}

describe('motion math utilities', () => {
  it('calculates distance without NaN', () => {
    expect(
      calculateDistance(
        {
          x: 0,
          y: 0,
        },
        {
          x: 3,
          y: 4,
        }
      )
    ).toBe(5)
  })

  it('calculates elbow angle in degrees', () => {
    const angle =
      calculateElbowAngle(
        {
          x: 0,
          y: 0,
          z: 0,
        },
        {
          x: 1,
          y: 0,
          z: 0,
        },
        {
          x: 2,
          y: 0,
          z: 0,
        }
      )

    expect(angle).toBeCloseTo(180)
  })
})

describe('biomechanical punch positives', () => {
  it('detects exactly one valid left jab from guard', () => {
    const result =
      run(validJabSequence())

    expect(result.punches).toEqual(['jab'])
  })

  it('detects exactly one valid right cross with torso rotation', () => {
    const result =
      run(validCrossSequence())

    expect(result.punches).toEqual(['cross'])
    expect(
      Math.abs(result.events[0].metrics.torsoRotation)
    ).toBeGreaterThan(0.01)
  })

  it('allows jab with small opposite hand movement', () => {
    const result =
      run(
        validJabSequence({
          oppositeHandAmount: 0.35,
        })
      )

    expect(result.punches).toEqual(['jab'])
  })

  it('detects jab then cross combo in order', () => {
    const result =
      run([
        ...validJabSequence(),
        ...guardFrames(7),
        ...validCrossSequence(),
      ])

    expect(result.punches).toEqual([
      'jab',
      'cross',
    ])
  })

  it('detects cross then jab combo in order', () => {
    const result =
      run([
        ...validCrossSequence(),
        ...guardFrames(7),
        ...validJabSequence(),
      ])

    expect(result.punches).toEqual([
      'cross',
      'jab',
    ])
  })

  it.each([
    20,
    30,
    60,
  ])('detects one jab at %i fps', (fps) => {
    const result =
      run(
        validJabSequence({
          fps,
        }),
        {
          fps,
        }
      )

    expect(result.punches).toEqual(['jab'])
  })

  it.each([
    20,
    30,
    60,
  ])('detects one cross at %i fps', (fps) => {
    const result =
      run(
        validCrossSequence({
          fps,
        }),
        {
          fps,
        }
      )

    expect(result.punches).toEqual(['cross'])
  })

  it('tolerates moderate coordinate noise without duplicate event', () => {
    const result =
      run(
        validJabSequence({
          noise: 3,
        })
      )

    expect(result.punches).toEqual(['jab'])
  })

  it('is ready for a second jab after returning to guard', () => {
    const result =
      run([
        ...validJabSequence(),
        ...guardFrames(9),
        ...validJabSequence(),
      ])

    expect(result.punches).toEqual([
      'jab',
      'jab',
    ])
  })
})

describe('anti false positive motion negatives', () => {
  it('rejects horizontal left hand wave', () => {
    const result =
      run(horizontalWaveSequence('left'))

    expect(result.punches).toEqual([])
    expect(result.debug.rejectedReason).toBe('horizontal_swing')
  })

  it('rejects horizontal right hand wave', () => {
    const result =
      run(horizontalWaveSequence('right'))

    expect(result.punches).toEqual([])
  })

  it('rejects vertical hand wave', () => {
    const result =
      run(verticalWaveSequence('left'))

    expect(result.punches).toEqual([])
    expect([
      'vertical_wave',
      'wrong_direction',
      'insufficient_elbow_extension',
    ]).toContain(result.debug.rejectedReason)
  })

  it('rejects random wrist jitter', () => {
    const result =
      run(randomJitterSequence())

    expect(result.punches).toEqual([])
  })

  it('rejects fast wrist movement without elbow extension', () => {
    const sequence = [
      ...guardFrames(7),
      ...[
        0.2,
        0.5,
        0.8,
        1,
      ].map((amount) =>
        createPose({
          left_wrist: {
            x: 430,
            y: 282,
            z: -5 - 170 * amount,
          },
          left_elbow: {
            x: 405,
            y: 294,
            z: -10,
          },
        })
      ),
      ...Array.from(
        {
          length: 26,
        },
        () =>
          createPose({
            left_wrist: {
              x: 430,
              y: 282,
              z: -175,
            },
            left_elbow: {
              x: 405,
              y: 294,
              z: -10,
            },
          })
      ),
    ]

    const result =
      run(sequence)

    expect(result.punches).toEqual([])
    expect([
      'insufficient_elbow_extension',
      'duration_too_long',
    ]).toContain(result.debug.rejectedReason)
  })

  it('rejects extension without starting from guard', () => {
    const result =
      run(noGuardJabSequence())

    expect(result.punches).toEqual([])
    expect(result.debug.rejectedReason).toBe('not_from_guard')
  })

  it('rejects extension without retraction', () => {
    const result =
      run(noRetractionJabSequence())

    expect(result.punches).toEqual([])
    expect([
      'no_retraction',
      'hand_not_reset',
      'return_timeout',
    ]).toContain(result.debug.rejectedReason)
  })

  it('does not repeat event while hand is held extended', () => {
    const result =
      run([
        ...validJabSequence().slice(0, 14),
        ...Array.from(
          {
            length: 20,
          },
          () => validJabSequence()[13]
        ),
      ])

    expect(result.punches.length).toBeLessThanOrEqual(1)
  })

  it('rejects right straight without torso rotation', () => {
    const result =
      run(
        validCrossSequence({
          rotate: false,
        })
      )

    expect(result.punches).toEqual([])
    expect(result.debug.rejectedReason).toBe('insufficient_torso_rotation')
  })

  it('rejects both hands thrusting forward simultaneously', () => {
    const result =
      run(simultaneousThrustSequence())

    expect(result.punches).toEqual([])
  })

  it('rejects low visibility wrist or elbow', () => {
    const result =
      run(lowVisibilitySequence())

    expect(result.punches).toEqual([])
    expect(result.debug.rejectedReason).toBe('tracking_invalid')
  })
})

describe('timestamp, reset, slip, and performance behavior', () => {
  it('keeps slip detection working', () => {
    const detector =
      createMotionDetector()

    detector.update(
      createPose(),
      1000
    )

    const events =
      detector.update(
        createPose({
          nose: {
            x: 452,
            y: 232,
            z: 0,
          },
        }),
        1100
      )

    expect(events.map((event) => event.type)).toContain('slipLeft')
  })

  it('rejects duplicate timestamps without crashing', () => {
    const detector =
      createMotionDetector()

    detector.update(
      createPose(),
      1000
    )

    const events =
      detector.update(
        createPose(),
        1000
      )

    expect(events).toEqual([])
    expect(detector.getDebug().rejectedReason).toBe('invalid_timestamp')
  })

  it('cancels partial sequence after a large frame gap', () => {
    const detector =
      createMotionDetector()

    runSequence(
      detector,
      guardFrames(7),
      {
        startAt: 1000,
      }
    )

    detector.update(
      validJabSequence()[8],
      1600
    )

    const events =
      detector.update(
        validJabSequence()[9],
        2200
      )

    expect(events).toEqual([])
    expect(detector.getDebug().rejectedReason).toBe('frame_gap_too_large')
  })

  it('reset clears partial state and prevents ghost punch', () => {
    const detector =
      createMotionDetector()

    runSequence(
      detector,
      [
        ...guardFrames(7),
        ...validJabSequence().slice(7, 11),
      ]
    )

    detector.reset()

    const events =
      runSequence(
        detector,
        guardFrames(8)
      )

    expect(events).toEqual([])
    expect(detector.getDebug()?.rejectedReason).not.toBe('no_retraction')
  })

  it('handles invalid landmarks without crashing', () => {
    const detector =
      createMotionDetector()

    const events =
      detector.update(
        {
          keypoints: [],
        },
        1000
      )

    expect(events).toEqual([])
    expect(detector.getDebug().rejectedReason).toBe('tracking_invalid')
  })

  it('processes 3000 synthetic frames without crashing', () => {
    const detector =
      createMotionDetector()
    const sequence =
      randomJitterSequence()
    const startedAt =
      performance.now()

    for (let index = 0; index < 3000; index += 1) {
      detector.update(
        sequence[index % sequence.length],
        1000 + index * 34
      )
    }

    const elapsed =
      performance.now() - startedAt

    expect(elapsed).toBeGreaterThanOrEqual(0)
  })
})
