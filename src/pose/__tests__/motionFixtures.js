function keypoint(
  name,
  point,
  score = 0.99
) {
  return {
    name,
    x: point.x,
    y: point.y,
    z: point.z ?? 0,
    score,
  }
}

export function createPose(overrides = {}) {
  const points = {
    nose: {
      x: 500,
      y: 232,
      z: 0,
    },
    left_shoulder: {
      x: 440,
      y: 300,
      z: 0,
    },
    right_shoulder: {
      x: 560,
      y: 300,
      z: 0,
    },
    left_elbow: {
      x: 405,
      y: 294,
      z: -10,
    },
    right_elbow: {
      x: 595,
      y: 294,
      z: -10,
    },
    left_wrist: {
      x: 430,
      y: 282,
      z: -5,
    },
    right_wrist: {
      x: 570,
      y: 282,
      z: -5,
    },
    left_hip: {
      x: 450,
      y: 470,
      z: 0,
    },
    right_hip: {
      x: 550,
      y: 470,
      z: 0,
    },
    ...overrides,
  }

  return {
    keypoints: Object.entries(points).map(([name, point]) =>
      keypoint(
        name,
        point,
        point.score ?? 0.99
      )
    ),
  }
}

export function lerpPoint(
  start,
  end,
  amount
) {
  return {
    x:
      start.x +
      (end.x - start.x) * amount,
    y:
      start.y +
      (end.y - start.y) * amount,
    z:
      (start.z ?? 0) +
      ((end.z ?? 0) - (start.z ?? 0)) * amount,
  }
}

export function guardFrames(count = 6) {
  return Array.from(
    {
      length: count,
    },
    () => createPose()
  )
}

export function leftJabFrame(
  amount,
  extras = {}
) {
  return createPose({
    left_wrist:
      lerpPoint(
        {
          x: 430,
          y: 282,
          z: -5,
        },
        {
          x: 420,
          y: 284,
          z: -178,
        },
        amount
      ),
    left_elbow:
      lerpPoint(
        {
          x: 405,
          y: 294,
          z: -10,
        },
        {
          x: 430,
          y: 294,
          z: -88,
        },
        amount
      ),
    ...extras,
  })
}

export function rightCrossFrame(
  amount,
  rotate = true,
  extras = {}
) {
  const rotation = rotate ? amount : 0

  return createPose({
    right_shoulder: {
      x: 560,
      y: 300,
      z: -16 * rotation,
    },
    left_shoulder: {
      x: 440,
      y: 300,
      z: 12 * rotation,
    },
    right_wrist:
      lerpPoint(
        {
          x: 570,
          y: 282,
          z: -5,
        },
        {
          x: 580,
          y: 284,
          z: -182,
        },
        amount
      ),
    right_elbow:
      lerpPoint(
        {
          x: 595,
          y: 294,
          z: -10,
        },
        {
          x: 570,
          y: 294,
          z: -92,
        },
        amount
      ),
    ...extras,
  })
}

export function validJabSequence({
  fps = 30,
  noise = 0,
  oppositeHandAmount = 0,
} = {}) {
  const amounts = [
    0.18,
    0.4,
    0.68,
    0.9,
    1,
    0.78,
    0.5,
    0.24,
    0,
  ]

  return [
    ...guardFrames(Math.ceil(fps * 0.28)),
    ...amounts.map((amount, index) =>
      leftJabFrame(
        amount,
        {
          right_wrist:
            lerpPoint(
              {
                x: 570,
                y: 282,
                z: -5,
              },
              {
                x: 568,
                y: 283,
                z: -24,
              },
              oppositeHandAmount * amount
            ),
          left_wrist:
            addNoise(
              leftJabFrame(amount).keypoints.find((item) =>
                item.name === 'left_wrist'
              ),
              noise,
              index
            ),
        }
      )
    ),
    ...guardFrames(Math.ceil(fps * 0.3)),
  ]
}

export function validCrossSequence({
  fps = 30,
  rotate = true,
} = {}) {
  const amounts = [
    0.18,
    0.42,
    0.7,
    0.92,
    1,
    0.76,
    0.48,
    0.2,
    0,
  ]

  return [
    ...guardFrames(Math.ceil(fps * 0.28)),
    ...amounts.map((amount) =>
      rightCrossFrame(
        amount,
        rotate
      )
    ),
    ...guardFrames(Math.ceil(fps * 0.3)),
  ]
}

export function horizontalWaveSequence(side = 'left') {
  const frames =
    guardFrames(7)

  for (const amount of [
    0.25,
    0.55,
    0.85,
    1,
    0.6,
    0.2,
  ]) {
    frames.push(
      createPose({
        [`${side}_wrist`]: {
          x:
            side === 'left'
              ? 430 - 210 * amount
              : 570 + 210 * amount,
          y: 282,
          z: -8,
        },
        [`${side}_elbow`]: {
          x:
            side === 'left'
              ? 405 - 40 * amount
              : 595 + 40 * amount,
          y: 294,
          z: -10,
        },
      })
    )
  }

  return [
    ...frames,
    ...guardFrames(6),
  ]
}

export function verticalWaveSequence(side = 'left') {
  return [
    ...guardFrames(7),
    ...[
      0.2,
      0.55,
      0.9,
      1,
      0.6,
      0.2,
    ].map((amount) =>
      createPose({
        [`${side}_wrist`]: {
          x:
            side === 'left'
              ? 430
              : 570,
          y: 282 - 115 * amount,
          z: -7,
        },
        [`${side}_elbow`]: {
          x:
            side === 'left'
              ? 405
              : 595,
          y: 294 - 30 * amount,
          z: -10,
        },
      })
    ),
    ...guardFrames(6),
  ]
}

export function noRetractionJabSequence() {
  return [
    ...guardFrames(7),
    ...[
      0.22,
      0.48,
      0.75,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
      1,
    ].map((amount) => leftJabFrame(amount)),
  ]
}

export function noGuardJabSequence() {
  return [
    leftJabFrame(0.2),
    leftJabFrame(0.45),
    leftJabFrame(0.75),
    leftJabFrame(1),
    leftJabFrame(0.5),
    createPose(),
  ]
}

export function randomJitterSequence() {
  const frames =
    guardFrames(3)

  for (let index = 0; index < 28; index += 1) {
    const dx =
      Math.sin(index * 1.7) * 18
    const dy =
      Math.cos(index * 2.1) * 16
    const dz =
      Math.sin(index * 0.9) * 12

    frames.push(
      createPose({
        left_wrist: {
          x: 430 + dx,
          y: 282 + dy,
          z: -5 + dz,
        },
        right_wrist: {
          x: 570 - dx,
          y: 282 - dy,
          z: -5 - dz,
        },
      })
    )
  }

  return frames
}

export function simultaneousThrustSequence() {
  return [
    ...guardFrames(7),
    ...[
      0.2,
      0.48,
      0.78,
      1,
      0.6,
      0.2,
      0,
    ].map((amount) =>
      createPose({
        left_wrist:
          lerpPoint(
            {
              x: 430,
              y: 282,
              z: -5,
            },
            {
              x: 420,
              y: 284,
              z: -172,
            },
            amount
          ),
        left_elbow:
          lerpPoint(
            {
              x: 405,
              y: 294,
              z: -10,
            },
            {
              x: 430,
              y: 294,
              z: -86,
            },
            amount
          ),
        right_wrist:
          lerpPoint(
            {
              x: 570,
              y: 282,
              z: -5,
            },
            {
              x: 580,
              y: 284,
              z: -172,
            },
            amount
          ),
        right_elbow:
          lerpPoint(
            {
              x: 595,
              y: 294,
              z: -10,
            },
            {
              x: 570,
              y: 294,
              z: -86,
            },
            amount
          ),
      })
    ),
    ...guardFrames(6),
  ]
}

function addNoise(
  point,
  amount,
  index
) {
  if (!amount) {
    return point
  }

  return {
    x:
      point.x +
      Math.sin(index * 2.3) * amount,
    y:
      point.y +
      Math.cos(index * 1.9) * amount,
    z:
      point.z +
      Math.sin(index * 1.3) * amount,
  }
}

export function lowVisibilitySequence() {
  return validJabSequence().map((pose, index) => {
    if (index < 5) {
      return pose
    }

    return {
      keypoints: pose.keypoints.map((point) =>
        point.name === 'left_wrist' ||
        point.name === 'left_elbow'
          ? {
              ...point,
              score: 0.05,
            }
          : point
      ),
    }
  })
}

export function runSequence(
  detector,
  sequence,
  {
    fps = 30,
    startAt = 1000,
  } = {}
) {
  const events = []
  let timestamp = startAt
  const step =
    1000 / fps

  for (const pose of sequence) {
    timestamp += step
    events.push(
      ...detector.update(
        pose,
        timestamp
      )
    )
  }

  return events
}
