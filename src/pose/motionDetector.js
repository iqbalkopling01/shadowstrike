import {
  CROSS_DAMAGE,
  JAB_DAMAGE,
  MOTION_THRESHOLDS,
  POSE_MIN_SCORE,
  PLAYER_STANCE,
  SLIP_COOLDOWN,
  SLIP_THRESHOLD,
} from '../store/constants'

const REQUIRED_KEYPOINTS = [
  'nose',
  'left_shoulder',
  'right_shoulder',
  'left_elbow',
  'right_elbow',
  'left_wrist',
  'right_wrist',
]

const OPTIONAL_KEYPOINTS = [
  'left_hip',
  'right_hip',
]

const DAMAGE_BY_ACTION = {
  jab: JAB_DAMAGE,
  cross: CROSS_DAMAGE,
}

const HAND_CONFIG = {
  orthodox: {
    left: 'jab',
    right: 'cross',
  },
}

const INITIAL_HAND_STATE = {
  phase: 'guard',
  guardSince: 0,
  startedAt: 0,
  impactAt: 0,
  cooldownUntil: 0,
  startExtension: 0,
  startElbowAngle: 0,
  startTorsoRotation: 0,
  startShoulderWidth: 0,
  peakExtension: 0,
  peakElbowAngle: 0,
  peakSpeed: 0,
  maxForwardZ: 0,
  rejectedReason: null,
}

function cloneHandState() {
  return {
    ...INITIAL_HAND_STATE,
  }
}

function getPoint(
  keypoints,
  name
) {
  const point =
    keypoints.find((item) => item.name === name)

  if (
    !point ||
    !Number.isFinite(point.score) ||
    point.score < POSE_MIN_SCORE ||
    !Number.isFinite(point.x) ||
    !Number.isFinite(point.y)
  ) {
    return null
  }

  return {
    ...point,
    z:
      typeof point.z === 'number' &&
      !Number.isNaN(point.z)
        ? point.z
        : 0,
  }
}

export function calculateDistance(
  first,
  second
) {
  return Math.hypot(
    first.x - second.x,
    first.y - second.y
  )
}

export function calculateDistance3d(
  first,
  second
) {
  return Math.hypot(
    first.x - second.x,
    first.y - second.y,
    (first.z ?? 0) - (second.z ?? 0)
  )
}

function smoothPoint(
  previous,
  next
) {
  if (!previous) {
    return next
  }

  const alpha =
    MOTION_THRESHOLDS.SMOOTHING.POSITION_ALPHA

  return {
    ...next,
    x:
      previous.x +
      (next.x - previous.x) * alpha,
    y:
      previous.y +
      (next.y - previous.y) * alpha,
    z:
      previous.z +
      (next.z - previous.z) * alpha,
  }
}

export function calculateElbowAngle(
  first,
  center,
  last
) {
  const firstVector = {
    x: first.x - center.x,
    y: first.y - center.y,
    z: (first.z ?? 0) - (center.z ?? 0),
  }

  const lastVector = {
    x: last.x - center.x,
    y: last.y - center.y,
    z: (last.z ?? 0) - (center.z ?? 0),
  }

  const dot =
    firstVector.x * lastVector.x +
    firstVector.y * lastVector.y +
    firstVector.z * lastVector.z

  const firstLength =
    Math.hypot(
      firstVector.x,
      firstVector.y,
      firstVector.z
    )

  const lastLength =
    Math.hypot(
      lastVector.x,
      lastVector.y,
      lastVector.z
    )

  if (
    firstLength === 0 ||
    lastLength === 0
  ) {
    return 0
  }

  const value =
    Math.max(
      -1,
      Math.min(
        1,
        dot / (firstLength * lastLength)
      )
    )

  return Math.acos(value) * 180 / Math.PI
}

function getTorsoRotation(
  points,
  shoulderWidth
) {
  const shoulderDepth =
    (
      points.right_shoulder.z -
      points.left_shoulder.z
    ) / shoulderWidth

  const hipDepth =
    (
      points.right_hip.z -
      points.left_hip.z
    ) / shoulderWidth

  return shoulderDepth - hipDepth
}

function buildFrame(
  pose,
  previousFrame,
  previousTimestamp,
  timestamp
) {
  if (!pose?.keypoints?.length) {
    return null
  }

  const points = {}

  for (const name of REQUIRED_KEYPOINTS) {
    const point =
      getPoint(
        pose.keypoints,
        name
      )

    if (!point) {
      return null
    }

    points[name] =
      smoothPoint(
        previousFrame?.points?.[name],
        point
      )
  }

  const shoulderWidth =
    Math.max(
      calculateDistance(
        points.left_shoulder,
        points.right_shoulder
      ),
      1
    )

  for (const name of OPTIONAL_KEYPOINTS) {
    const point =
      getPoint(
        pose.keypoints,
        name
      )

    if (point) {
      points[name] =
        smoothPoint(
          previousFrame?.points?.[name],
          point
        )
    }
  }

  points.left_hip =
    points.left_hip ??
    previousFrame?.points?.left_hip ??
    {
      ...points.left_shoulder,
      y:
        points.left_shoulder.y +
        shoulderWidth * 1.45,
    }

  points.right_hip =
    points.right_hip ??
    previousFrame?.points?.right_hip ??
    {
      ...points.right_shoulder,
      y:
        points.right_shoulder.y +
        shoulderWidth * 1.45,
    }

  const deltaSeconds =
    previousTimestamp
      ? Math.max(
          (timestamp - previousTimestamp) / 1000,
          1 / 120
        )
      : 1 / 60

  const velocities = {}

  for (const name of [
    ...REQUIRED_KEYPOINTS,
    ...OPTIONAL_KEYPOINTS,
  ]) {
    const previousPoint =
      previousFrame?.points?.[name]

    velocities[name] =
      previousPoint
        ? {
            x:
              (points[name].x - previousPoint.x) /
              shoulderWidth /
              deltaSeconds,
            y:
              (points[name].y - previousPoint.y) /
              shoulderWidth /
              deltaSeconds,
            z:
              (points[name].z - previousPoint.z) /
              shoulderWidth /
              deltaSeconds,
          }
        : {
            x: 0,
            y: 0,
            z: 0,
          }
  }

  const rawTorsoRotation =
    getTorsoRotation(
      points,
      shoulderWidth
    )

  const torsoRotation =
    previousFrame
      ? previousFrame.torsoRotation +
        (
          rawTorsoRotation -
          previousFrame.torsoRotation
        ) * MOTION_THRESHOLDS.SMOOTHING.TORSO_ALPHA
      : rawTorsoRotation

  return {
    points,
    shoulderWidth,
    velocities,
    torsoRotation,
  }
}

function getHandMetrics(
  frame,
  side
) {
  const shoulder =
    frame.points[`${side}_shoulder`]
  const elbow =
    frame.points[`${side}_elbow`]
  const wrist =
    frame.points[`${side}_wrist`]
  const nose =
    frame.points.nose
  const velocity =
    frame.velocities[`${side}_wrist`]

  const extension =
    calculateDistance3d(
      shoulder,
      wrist
    ) / frame.shoulderWidth

  const faceDistance =
    calculateDistance(
      nose,
      wrist
    ) / frame.shoulderWidth

  const elbowAngle =
    calculateElbowAngle(
      shoulder,
      elbow,
      wrist
    )

  const speed =
    Math.hypot(
      velocity.x,
      velocity.y,
      velocity.z
    )

  const inGuard =
    (
      extension <=
      MOTION_THRESHOLDS.GUARD.MAX_SHOULDER_DISTANCE ||
      faceDistance <=
      MOTION_THRESHOLDS.GUARD.MAX_FACE_DISTANCE
    ) &&
    elbowAngle <=
      MOTION_THRESHOLDS.GUARD.MAX_ELBOW_ANGLE

  const stableGuard =
    inGuard &&
    speed <=
      MOTION_THRESHOLDS.GUARD.MAX_STABLE_SPEED

  return {
    shoulder,
    wrist,
    extension,
    faceDistance,
    elbowAngle,
    speed,
    velocity,
    inGuard,
    stableGuard,
  }
}

function getTravel(
  frame,
  state,
  side
) {
  const currentWrist =
    frame.points[`${side}_wrist`]
  const startWrist =
    state.startWrist

  if (!startWrist) {
    return {
      x: 0,
      y: 0,
      forwardZ: 0,
    }
  }

  return {
    x:
      (currentWrist.x - startWrist.x) /
      frame.shoulderWidth,
    y:
      (currentWrist.y - startWrist.y) /
      frame.shoulderWidth,
    forwardZ:
      (startWrist.z - currentWrist.z) /
      frame.shoulderWidth,
  }
}

function reject(
  state,
  reason,
  timestamp
) {
  state.phase = 'cooldown'
  state.cooldownUntil =
    timestamp + MOTION_THRESHOLDS.PUNCH.COOLDOWN_MS
  state.rejectedReason = reason
}

function startExtension(
  state,
  metrics,
  frame,
  side,
  timestamp
) {
  state.phase = 'extending'
  state.startedAt = timestamp
  state.impactAt = 0
  state.startExtension = metrics.extension
  state.startElbowAngle = metrics.elbowAngle
  state.startTorsoRotation = frame.torsoRotation
  state.startShoulderWidth = frame.shoulderWidth
  state.startWrist = {
    ...frame.points[`${side}_wrist`],
  }
  state.peakExtension = metrics.extension
  state.peakElbowAngle = metrics.elbowAngle
  state.peakSpeed = metrics.speed
  state.maxForwardZ = 0
  state.rejectedReason = null
}

function isHorizontalSwing(
  travel,
  extensionGain
) {
  const horizontal =
    Math.abs(travel.x)

  if (
    horizontal >
    MOTION_THRESHOLDS.DIRECTION.MAX_HORIZONTAL_TRAVEL
  ) {
    return true
  }

  const forwardSignal =
    Math.max(
      Math.abs(travel.forwardZ),
      extensionGain
    )

  return (
    horizontal >
    forwardSignal *
      MOTION_THRESHOLDS.DIRECTION.HORIZONTAL_SWING_RATIO
  )
}

function isVerticalLift(
  travel,
  extensionGain
) {
  return (
    Math.abs(travel.y) >
      MOTION_THRESHOLDS.DIRECTION.MAX_VERTICAL_TRAVEL &&
    Math.abs(travel.forwardZ) <
      MOTION_THRESHOLDS.DIRECTION.MIN_FORWARD_Z &&
    extensionGain <
      MOTION_THRESHOLDS.PUNCH.IMPACT_EXTENSION
  )
}

function hasOffhandGuard(
  frame,
  action
) {
  const offhandSide =
    action === 'jab'
      ? 'right'
      : 'left'

  const offhand =
    getHandMetrics(
      frame,
      offhandSide
    )

  const maxExtension =
    action === 'jab'
      ? MOTION_THRESHOLDS.JAB.MAX_OFFHAND_EXTENSION
      : MOTION_THRESHOLDS.CROSS.MAX_OFFHAND_EXTENSION

  return offhand.extension <= maxExtension
}

function hasCrossRotation(
  frame,
  state
) {
  const torsoDelta =
    Math.abs(
      frame.torsoRotation -
      state.startTorsoRotation
    )

  const shoulderWidthChange =
    state.startShoulderWidth > 0
      ? Math.abs(
          frame.shoulderWidth -
          state.startShoulderWidth
        ) / state.startShoulderWidth
      : 0

  return (
    torsoDelta >=
      MOTION_THRESHOLDS.CROSS.MIN_TORSO_ROTATION ||
    shoulderWidthChange >=
      MOTION_THRESHOLDS.CROSS.MIN_SHOULDER_WIDTH_CHANGE
  )
}

function updatePunchHand(
  state,
  frame,
  side,
  action,
  timestamp
) {
  const metrics =
    getHandMetrics(
      frame,
      side
    )

  if (state.phase === 'cooldown') {
    if (
      timestamp >= state.cooldownUntil &&
      metrics.inGuard
    ) {
      state.phase = 'guard'
      state.guardSince = metrics.stableGuard
        ? timestamp
        : 0
    }

    return null
  }

  if (state.phase === 'guard') {
    if (metrics.stableGuard) {
      state.guardSince =
        state.guardSince || timestamp
    } else if (!metrics.inGuard) {
      state.guardSince = 0
    }

    const stableFor =
      state.guardSince
        ? timestamp - state.guardSince
        : 0

    const ready =
      stableFor >= MOTION_THRESHOLDS.GUARD.STABLE_MS

    if (
      metrics.speed >
        MOTION_THRESHOLDS.PUNCH.MIN_WRIST_SPEED &&
      !ready
    ) {
      state.rejectedReason = 'not_from_guard'
      return null
    }

    if (
      ready &&
      metrics.speed >
        MOTION_THRESHOLDS.PUNCH.MIN_WRIST_SPEED &&
      metrics.extension >
        state.startExtension
    ) {
      startExtension(
        state,
        metrics,
        frame,
        side,
        timestamp
      )
    }

    return null
  }

  if (state.phase === 'extending') {
    const elapsed =
      timestamp - state.startedAt

    const extensionGain =
      metrics.extension - state.startExtension

    const elbowGain =
      metrics.elbowAngle - state.startElbowAngle

    const travel =
      getTravel(
        frame,
        state,
        side
      )

    state.peakExtension =
      Math.max(
        state.peakExtension,
        metrics.extension
      )
    state.peakElbowAngle =
      Math.max(
        state.peakElbowAngle,
        metrics.elbowAngle
      )
    state.peakSpeed =
      Math.max(
        state.peakSpeed,
        metrics.speed
      )
    state.maxForwardZ =
      Math.max(
        state.maxForwardZ,
        travel.forwardZ
      )

    if (elapsed > MOTION_THRESHOLDS.PUNCH.MAX_EXTENSION_MS) {
      reject(
        state,
        'duration_too_long',
        timestamp
      )
      return null
    }

    if (
      isHorizontalSwing(
        travel,
        extensionGain
      )
    ) {
      reject(
        state,
        'horizontal_swing',
        timestamp
      )
      return null
    }

  if (
    isVerticalLift(
      travel,
      extensionGain
    )
  ) {
    reject(
      state,
      'vertical_wave',
      timestamp
    )
    return null
  }

    const hasForwardSignal =
      state.maxForwardZ >=
        MOTION_THRESHOLDS.DIRECTION.MIN_FORWARD_Z ||
      extensionGain >=
        MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_GAIN

    const offhandGuarded =
      hasOffhandGuard(
        frame,
        action
      )

    const hasImpactShape =
      elapsed >= MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_MS &&
      extensionGain >=
        MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_GAIN &&
      metrics.extension >=
        MOTION_THRESHOLDS.PUNCH.IMPACT_EXTENSION &&
      elbowGain >=
        MOTION_THRESHOLDS.PUNCH.MIN_ELBOW_GAIN &&
      metrics.elbowAngle >=
        MOTION_THRESHOLDS.PUNCH.IMPACT_ELBOW_ANGLE &&
      state.peakSpeed >=
        MOTION_THRESHOLDS.PUNCH.MIN_WRIST_SPEED &&
      hasForwardSignal &&
      offhandGuarded

    if (
      hasImpactShape &&
      action === 'cross' &&
      !hasCrossRotation(
        frame,
        state
      )
    ) {
      reject(
        state,
        'insufficient_torso_rotation',
        timestamp
      )
      return null
    }

    if (hasImpactShape) {
      state.phase = 'impact'
      state.impactAt = timestamp
    } else if (
      elapsed >= MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_MS &&
      extensionGain >=
        MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_GAIN &&
      elbowGain <
        MOTION_THRESHOLDS.PUNCH.MIN_ELBOW_GAIN
    ) {
      reject(
        state,
        'insufficient_elbow_extension',
        timestamp
      )
    } else if (
      elapsed >= MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_MS &&
      extensionGain >=
        MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_GAIN &&
      !offhandGuarded
    ) {
      reject(
        state,
        'opposite_hand_not_guarded',
        timestamp
      )
    } else if (
      elapsed >= MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_MS &&
      metrics.speed <
        MOTION_THRESHOLDS.PUNCH.MIN_WRIST_SPEED &&
      extensionGain <
        MOTION_THRESHOLDS.PUNCH.MIN_EXTENSION_GAIN
    ) {
      reject(
        state,
        'insufficient_extension',
        timestamp
      )
    }

    return null
  }

  if (state.phase === 'impact') {
    const elapsed =
      timestamp - state.impactAt

    const extensionDrop =
      state.peakExtension - metrics.extension

    if (
      extensionDrop >=
        MOTION_THRESHOLDS.RETRACTION.MIN_EXTENSION_DROP ||
      metrics.extension <=
        MOTION_THRESHOLDS.RETRACTION.RETURN_EXTENSION
    ) {
      state.phase = 'retracting'
      return null
    }

    if (
      elapsed >
      MOTION_THRESHOLDS.RETRACTION.MAX_RETRACTION_MS
    ) {
      reject(
        state,
        'no_retraction',
        timestamp
      )
    }

    return null
  }

  if (state.phase === 'retracting') {
    const elapsed =
      timestamp - state.impactAt

    if (metrics.stableGuard) {
      state.phase = 'cooldown'
      state.cooldownUntil =
        timestamp + MOTION_THRESHOLDS.PUNCH.COOLDOWN_MS
      state.rejectedReason = null

      return {
        type: action,
        timestamp,
        damage: DAMAGE_BY_ACTION[action],
        confidence:
          Math.min(
            1,
            (
              state.peakExtension -
              state.startExtension
            ) * 1.4
          ),
        hand: side,
        metrics: {
          peakVelocity: state.peakSpeed,
          elbowExtension:
            state.peakElbowAngle -
            state.startElbowAngle,
          forwardDisplacement: state.maxForwardZ,
          torsoRotation:
            frame.torsoRotation -
            state.startTorsoRotation,
          duration:
            timestamp - state.startedAt,
        },
      }
    }

    if (
      elapsed >
      MOTION_THRESHOLDS.PUNCH.MAX_TOTAL_MS
    ) {
      reject(
        state,
        'hand_not_reset',
        timestamp
      )
    }
  }

  return null
}

function detectSlip(
  frame,
  timestamp,
  cooldowns
) {
  const lastTimestamp =
    cooldowns.slip ?? 0

  if (timestamp - lastTimestamp < SLIP_COOLDOWN) {
    return null
  }

  const nose =
    frame.points.nose

  const centerX =
    (
      frame.points.left_shoulder.x +
      frame.points.right_shoulder.x
    ) / 2

  const offset =
    (nose.x - centerX) / frame.shoulderWidth

  if (Math.abs(offset) < SLIP_THRESHOLD) {
    return null
  }

  cooldowns.slip = timestamp

  return {
    type:
      offset < 0
        ? 'slipLeft'
        : 'slipRight',
    damage: 0,
    confidence:
      Math.min(
        1,
        Math.abs(offset) / (SLIP_THRESHOLD * 2)
      ),
  }
}

function buildDebug(
  frame,
  handStates,
  lastDetectedAction
) {
  const left =
    getHandMetrics(
      frame,
      'left'
    )
  const right =
    getHandMetrics(
      frame,
      'right'
    )
  const leftTravel =
    getTravel(
      frame,
      handStates.left,
      'left'
    )
  const rightTravel =
    getTravel(
      frame,
      handStates.right,
      'right'
    )

  const leftForward =
    Number(leftTravel.forwardZ.toFixed(3))
  const rightForward =
    Number(rightTravel.forwardZ.toFixed(3))

  return {
    leftHandState: handStates.left.phase,
    rightHandState: handStates.right.phase,
    leftElbowAngle:
      Math.round(left.elbowAngle),
    rightElbowAngle:
      Math.round(right.elbowAngle),
    leftWristVelocity:
      Number(left.speed.toFixed(2)),
    rightWristVelocity:
      Number(right.speed.toFixed(2)),
    leftExtensionRatio:
      Number(left.extension.toFixed(2)),
    rightExtensionRatio:
      Number(right.extension.toFixed(2)),
    torsoRotation:
      Number(frame.torsoRotation.toFixed(3)),
    leftForwardDisplacement: leftForward,
    rightForwardDisplacement: rightForward,
    leftLateralRatio:
      Number((
        Math.abs(leftTravel.x) /
        Math.max(
          Math.abs(leftTravel.forwardZ),
          0.001
        )
      ).toFixed(2)),
    rightLateralRatio:
      Number((
        Math.abs(rightTravel.x) /
        Math.max(
          Math.abs(rightTravel.forwardZ),
          0.001
        )
      ).toFixed(2)),
    leftInGuard: left.inGuard,
    rightInGuard: right.inGuard,
    leftRejectReason: handStates.left.rejectedReason,
    rightRejectReason: handStates.right.rejectedReason,
    rejectedReason:
      handStates.left.rejectedReason ||
      handStates.right.rejectedReason,
    lastDetectedAction,
    trackingValid: true,
  }
}

export function createMotionDetector() {
  let previousFrame = null
  let previousTimestamp = 0
  let lastDetectedAction = null
  let latestDebug = null

  const cooldowns = {}
  const handStates = {
    left: cloneHandState(),
    right: cloneHandState(),
  }

  function resetHands() {
    handStates.left = cloneHandState()
    handStates.right = cloneHandState()
  }

  return {
    reset() {
      previousFrame = null
      previousTimestamp = 0
      lastDetectedAction = null
      latestDebug = null
      resetHands()

      for (const key of Object.keys(cooldowns)) {
        delete cooldowns[key]
      }
    },

    getDebug() {
      return latestDebug
    },

    update(
      pose,
      timestamp = performance.now()
    ) {
      if (
        previousTimestamp &&
        timestamp <= previousTimestamp
      ) {
        latestDebug = {
          rejectedReason: 'invalid_timestamp',
          trackingValid: false,
          lastDetectedAction,
        }
        return []
      }

      if (
        previousTimestamp &&
        timestamp - previousTimestamp >
          MOTION_THRESHOLDS.TRACKING.MAX_FRAME_GAP_MS
      ) {
        resetHands()
        previousFrame = null
        previousTimestamp = timestamp
        latestDebug = {
          rejectedReason: 'frame_gap_too_large',
          trackingValid: false,
          lastDetectedAction,
        }
        return []
      }

      const frame =
        buildFrame(
          pose,
          previousFrame,
          previousTimestamp,
          timestamp
        )

      if (!frame) {
        latestDebug = {
          rejectedReason: 'tracking_invalid',
          trackingValid: false,
          lastDetectedAction,
        }
        return []
      }

      const stance =
        HAND_CONFIG[PLAYER_STANCE]

      const events = [
        updatePunchHand(
          handStates.left,
          frame,
          'left',
          stance.left,
          timestamp
        ),
        updatePunchHand(
          handStates.right,
          frame,
          'right',
          stance.right,
          timestamp
        ),
        detectSlip(
          frame,
          timestamp,
          cooldowns
        ),
      ].filter(Boolean)

      const punchEvent =
        events.find((event) =>
          event.type === 'jab' ||
          event.type === 'cross'
        )

      if (punchEvent) {
        lastDetectedAction = punchEvent.type
      }

      latestDebug =
        buildDebug(
          frame,
          handStates,
          lastDetectedAction
        )

      previousFrame = frame
      previousTimestamp = timestamp

      return events
    },
  }
}
