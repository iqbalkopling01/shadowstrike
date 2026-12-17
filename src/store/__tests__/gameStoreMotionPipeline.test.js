import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import {
  useGameStore,
} from '../gameStore'

describe('game store motion pipeline separation', () => {
  beforeEach(() => {
    useGameStore.getState().resetGame()
  })

  it('does not apply combat actions during calibration', () => {
    const store =
      useGameStore.getState()

    store.startRound()
    useGameStore.getState().openCalibration()
    useGameStore.getState().registerPlayerAction({
      type: 'jab',
      damage: 8,
    })

    const state =
      useGameStore.getState()

    expect(state.enemyHP).toBe(100)
    expect(state.score).toBe(0)
    expect(state.combo).toBe(0)
    expect(state.motionEvents).toHaveLength(1)
  })

  it('applies combat actions when playing outside calibration', () => {
    const store =
      useGameStore.getState()

    store.startRound()
    useGameStore.setState({
      enemyState: 'open',
    })
    useGameStore.getState().registerPlayerAction({
      type: 'jab',
      damage: 8,
    })

    const state =
      useGameStore.getState()

    expect(state.enemyHP).toBe(92)
    expect(state.score).toBeGreaterThan(0)
  })

  it('motion debug updates do not reset detector token', () => {
    const before =
      useGameStore.getState().motionResetToken

    useGameStore.getState().setMotionDebug({
      trackingValid: true,
    })

    expect(useGameStore.getState().motionResetToken).toBe(before)
  })

  it('resetMotionDetector increments token once per call', () => {
    const before =
      useGameStore.getState().motionResetToken

    useGameStore.getState().resetMotionDetector()

    expect(useGameStore.getState().motionResetToken).toBe(before + 1)
  })

  it('uses one store-owned calibration state and reset reason', () => {
    const before =
      useGameStore.getState().motionResetToken

    useGameStore.getState().openCalibration()

    expect(useGameStore.getState()).toMatchObject({
      calibrationOpen: true,
      gameState: 'menu',
      lastMotionResetReason: 'calibration_enter',
      motionResetToken: before + 1,
    })

    useGameStore.getState().closeCalibration()

    expect(useGameStore.getState()).toMatchObject({
      calibrationOpen: false,
      lastMotionResetReason: 'calibration_exit',
      motionResetToken: before + 2,
    })
  })
})
