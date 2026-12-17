import {
  describe,
  expect,
  it,
} from 'vitest'

import {
  CANONICAL_COORDINATE_UNITS,
  getKeypointVisibility,
  getKeypointScore,
  MEDIAPIPE_LANDMARK_NAMES,
  normalizeKeypointName,
  normalizePoseResult,
} from '../poseAdapter'

function landmark(
  index,
  overrides = {}
) {
  return {
    x: index,
    y: index + 1,
    z: -index,
    visibility: 0.9,
    ...overrides,
  }
}

const BLAZEPOSE_KEYPOINT_NAMES = [
  'nose',
  'left_eye_inner',
  'left_eye',
  'left_eye_outer',
  'right_eye_inner',
  'right_eye',
  'right_eye_outer',
  'left_ear',
  'right_ear',
  'mouth_left',
  'mouth_right',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
  'left_pinky',
  'right_pinky',
  'left_index',
  'right_index',
  'left_thumb',
  'right_thumb',
  'left_hip',
  'right_hip',
  'left_knee',
  'right_knee',
  'left_ankle',
  'right_ankle',
  'left_heel',
  'right_heel',
  'left_foot_index',
  'right_foot_index',
]

describe('pose adapter', () => {
  it('normalizes tfjs named keypoints', () => {
    const normalized =
      normalizePoseResult({
        keypoints: [
          {
            name: 'left_wrist',
            x: 1,
            y: 2,
            z: 3,
            score: 0.8,
          },
        ],
      })

    expect(normalized.keypoints).toEqual([
      {
        name: 'left_wrist',
        x: 1,
        y: 2,
        z: 3,
        score: 0.8,
        visibility: 0.8,
      },
    ])
  })

  it('normalizes the first TFJS Pose[] using named snake_case keypoints', () => {
    const normalized =
      normalizePoseResult([
        {
          keypoints: [
            'left_shoulder',
            'right_shoulder',
            'left_elbow',
            'right_elbow',
            'left_wrist',
            'right_wrist',
          ].map((name, index) => ({
            name,
            x: index,
            y: index + 1,
            score: 0.9,
          })),
        },
      ])

    expect(normalized.keypoints).toHaveLength(6)
    expect(
      normalized.keypoints.map((point) => point.name)
    ).toContain('left_shoulder')
  })

  it('accepts score when visibility is unavailable', () => {
    const normalized =
      normalizePoseResult({
        keypoints: [
          {
            name: 'left_shoulder',
            x: 1,
            y: 2,
            score: 0.81,
          },
        ],
      })

    expect(normalized.keypoints[0].score).toBe(0.81)
    expect(normalized.keypoints[0].visibility).toBe(0.81)
    expect(getKeypointScore({ score: 0.81 })).toBe(0.81)
  })

  it('uses visibility when a raw score is unavailable', () => {
    const normalized =
      normalizePoseResult({
        keypoints: [
          {
            name: 'left_shoulder',
            x: 1,
            y: 2,
            visibility: 0.73,
          },
        ],
      })

    expect(normalized.keypoints[0]).toMatchObject({
      x: 1,
      y: 2,
      score: 0.73,
      visibility: 0.73,
    })
    expect(getKeypointVisibility({ visibility: 0.73 })).toBe(0.73)
  })

  it('supports legacy nested position coordinates at the adapter boundary', () => {
    const normalized =
      normalizePoseResult({
        keypoints: [
          {
            name: 'left_shoulder',
            position: {
              x: 320,
              y: 240,
              z: -12,
            },
            score: 0.9,
          },
        ],
      })

    expect(normalized.coordinateUnits).toBe(
      CANONICAL_COORDINATE_UNITS
    )
    expect(normalized.keypoints[0]).toMatchObject({
      x: 320,
      y: 240,
      z: -12,
      score: 0.9,
      visibility: 0.9,
    })
  })

  it('preserves all 33 direct BlazePose keypoints and their coordinates', () => {
    const keypoints = BLAZEPOSE_KEYPOINT_NAMES.map(
      (name, index) => ({
        name,
        x: index * 10,
        y: index * 8,
        z:
          index === 0
            ? 0
            : -index,
        score: 0.92,
      })
    )

    const normalized =
      normalizePoseResult([{ keypoints }])

    expect(normalized.keypoints).toHaveLength(33)
    expect(normalized.keypoints[0]).toMatchObject({
      name: 'nose',
      x: 0,
      y: 0,
      z: 0,
      score: 0.92,
      visibility: 0.92,
    })
    expect(
      normalized.keypoints.find((point) =>
        point.name === 'right_wrist'
      )
    ).toMatchObject({
      x: 160,
      y: 128,
    })
  })

  it('normalizes supported camelCase keypoint aliases', () => {
    expect(normalizeKeypointName('leftShoulder')).toBe(
      'left_shoulder'
    )
    expect(normalizeKeypointName('right-wrist')).toBe(
      'right_wrist'
    )
  })

  it('normalizes MediaPipe indexed poseLandmarks', () => {
    const poseLandmarks = []

    for (const index of Object.keys(MEDIAPIPE_LANDMARK_NAMES)) {
      poseLandmarks[Number(index)] =
        landmark(Number(index))
    }

    const normalized =
      normalizePoseResult({
        poseLandmarks,
      })

    expect(
      normalized.keypoints.find((point) => point.name === 'left_shoulder').x
    ).toBe(11)
    expect(
      normalized.keypoints.find((point) => point.name === 'right_wrist').x
    ).toBe(16)
    expect(normalized.keypoints).toHaveLength(9)
  })

  it('handles empty pose result without crashing', () => {
    const normalized =
      normalizePoseResult(null)

    expect(normalized.keypoints).toEqual([])
  })

  it('handles a pose without keypoints without crashing', () => {
    const normalized =
      normalizePoseResult([{}])

    expect(normalized.keypoints).toEqual([])
  })

  it('uses null score for invalid visibility instead of NaN', () => {
    const normalized =
      normalizePoseResult({
        keypoints: [
          {
            name: 'left_wrist',
            x: 1,
            y: 2,
            score: Number.NaN,
          },
        ],
      })

    expect(normalized.keypoints[0].score).toBeNull()
    expect(normalized.keypoints[0].visibility).toBeNull()
    expect(normalized.keypoints[0].x).toBe(1)
    expect(normalized.keypoints[0].y).toBe(2)
  })

  it('keeps missing coordinates null instead of converting them to zero', () => {
    const normalized =
      normalizePoseResult({
        keypoints: [
          {
            name: 'left_wrist',
            score: 0.9,
          },
        ],
      })

    expect(normalized.keypoints[0]).toMatchObject({
      x: null,
      y: null,
      z: null,
      score: 0.9,
    })
    expect(JSON.stringify(normalized)).not.toContain('NaN')
  })
})
