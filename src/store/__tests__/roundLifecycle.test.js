import {
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest'

import {
  useGameStore,
} from '../gameStore'

describe('round lifecycle', () => {
  beforeEach(() => {
    useGameStore.getState().resetGame()
  })

  it('ends in a draw when the authoritative timer expires', () => {
    useGameStore.getState().startRound()
    useGameStore.getState().advanceRound(60_000)

    expect(useGameStore.getState()).toMatchObject({
      gameState: 'result',
      roundResult: 'draw',
      timeLeft: 0,
      lastCombatResult: 'time expired',
    })
  })

  it('ends in a win when the player depletes enemy HP', () => {
    useGameStore.getState().startRound()
    useGameStore.setState({
      enemyHP: 8,
      enemyState: 'open',
    })

    useGameStore.getState().registerPlayerAction({
      type: 'jab',
      damage: 8,
    })

    expect(useGameStore.getState()).toMatchObject({
      enemyHP: 0,
      enemyState: 'defeated',
      gameState: 'result',
      roundResult: 'win',
    })
  })

  it('ends in a loss when an enemy attack depletes player HP', () => {
    useGameStore.getState().startRound()
    useGameStore.setState({
      playerHP: 12,
      activeEnemyAttack: {
        damage: 12,
        dodged: false,
      },
    })

    useGameStore.getState().applyEnemyAIEvent({
      type: 'enemyAttackResolved',
    })

    expect(useGameStore.getState()).toMatchObject({
      playerHP: 0,
      gameState: 'result',
      roundResult: 'lose',
      lastCombatResult: 'player defeated',
    })
  })

  it('resets terminal round state before the next round starts', () => {
    useGameStore.getState().startRound()
    useGameStore.getState().advanceRound(60_000)
    useGameStore.getState().resetGame()

    expect(useGameStore.getState()).toMatchObject({
      gameState: 'menu',
      roundResult: null,
      timeLeft: 60,
      playerHP: 100,
      enemyHP: 100,
    })
  })
})
