import { create } from 'zustand'

import {
  ENEMY_ATTACK_DAMAGE,
  MAX_HP,
  ROUND_TIME,
} from './constants'

import {
  resolvePlayerAction,
} from '../game/combatEngine'

const initialGameState = {
  gameState: 'menu',
  playerHP: MAX_HP,
  enemyHP: MAX_HP,
  enemyState: 'idle',
  activeEnemyAttack: null,
  timeLeft: ROUND_TIME,
  roundResult: null,
  combo: 0,
  score: 0,
  totalAttempts: 0,
  successHits: 0,
  lastAction: null,
  lastCombatResult: 'ready',
  motionDebug: null,
  motionEvents: [],
  pipelineDiagnostics: null,
  calibrationOpen: false,
  motionResetToken: 0,
  lastMotionResetReason: 'initial',
  lastMotionResetAt: 0,
}

function getMotionReset(
  state,
  reason
) {
  return {
    motionResetToken:
      state.motionResetToken + 1,
    lastMotionResetReason: reason,
    lastMotionResetAt: performance.now(),
  }
}

export const useGameStore = create((set) => ({
  ...initialGameState,

  setGameState: (gameState) =>
    set({ gameState }),

  openCalibration: () =>
    set((state) => ({
      ...initialGameState,
      calibrationOpen: true,
      ...getMotionReset(
        state,
        'calibration_enter'
      ),
    })),

  closeCalibration: () =>
    set((state) => ({
      calibrationOpen: false,
      motionEvents: [],
      motionDebug: null,
      ...getMotionReset(
        state,
        'calibration_exit'
      ),
    })),

  startRound: () =>
    set((state) => ({
      ...initialGameState,
      gameState: 'playing',
      lastCombatResult: 'round started',
      ...getMotionReset(
        state,
        'game_start'
      ),
    })),

  advanceRound: (deltaMs) =>
    set((state) => {
      if (
        state.gameState !== 'playing' ||
        !Number.isFinite(deltaMs) ||
        deltaMs <= 0
      ) {
        return {}
      }

      const timeLeft =
        Math.max(
          0,
          state.timeLeft - deltaMs / 1000
        )

      if (timeLeft > 0) {
        return { timeLeft }
      }

      return {
        timeLeft: 0,
        gameState: 'result',
        roundResult: 'draw',
        activeEnemyAttack: null,
        lastCombatResult: 'time expired',
      }
    }),

  damageEnemy: (amount) =>
    set((state) => ({
      enemyHP: Math.max(0, state.enemyHP - amount),
    })),

  damagePlayer: (amount) =>
    set((state) => ({
      playerHP: Math.max(0, state.playerHP - amount),
    })),

  registerPlayerAction: (event) =>
    set((state) => {
      const motionEvents =
        [
          ...state.motionEvents,
          {
            ...event,
            receivedAt:
              performance.now(),
          },
        ].slice(-120)

      if (
        state.gameState !== 'playing' ||
        state.calibrationOpen ||
        state.enemyHP <= 0
      ) {
        return {
          motionEvents,
        }
      }

      const result =
        resolvePlayerAction(
          event,
          state
        )

      if (result.type === 'playerDefense') {
        return {
          motionEvents,
          activeEnemyAttack:
            result.activeEnemyAttack,
          lastAction: event.type,
          lastCombatResult: result.outcome,
        }
      }

      if (result.type !== 'playerAttack') {
        return {
          motionEvents,
          lastAction: event.type,
          lastCombatResult: result.outcome,
        }
      }

      const enemyHP =
        Math.max(
          0,
          state.enemyHP - result.damage
        )

      return {
        enemyHP,
        combo: result.nextCombo,
        score:
          state.score + result.scoreGain,
        totalAttempts:
          result.totalAttempts,
        successHits:
          result.successHits,
        enemyState:
          enemyHP === 0
            ? 'defeated'
            : result.outcome === 'hit'
            ? 'stunned'
            : state.enemyState,
        gameState:
          enemyHP === 0
            ? 'result'
            : state.gameState,
        roundResult:
          enemyHP === 0
            ? 'win'
            : state.roundResult,
        lastAction: event.type,
        lastCombatResult:
          enemyHP === 0
            ? 'enemy defeated'
            : result.outcome,
        motionEvents,
      }
    }),

  applyEnemyAIEvent: (event) =>
    set((state) => {
      if (state.gameState !== 'playing') {
        return {}
      }

      if (event.type === 'enemyTransition') {
        return {
          enemyState: event.enemyState,
          activeEnemyAttack:
            event.activeEnemyAttack ??
            (
              event.enemyState === 'attack'
                ? state.activeEnemyAttack
                : null
            ),
          lastCombatResult:
            event.enemyState === 'windup'
              ? `incoming ${event.windupAttack}`
              : state.lastCombatResult,
        }
      }

      if (event.type === 'enemyAttackResolved') {
        if (state.activeEnemyAttack?.dodged) {
          return {
            activeEnemyAttack: null,
            lastCombatResult: 'dodge success',
          }
        }

        const playerHP =
          Math.max(
            0,
            state.playerHP -
              (
                state.activeEnemyAttack?.damage ??
                ENEMY_ATTACK_DAMAGE
              )
          )

        return {
          playerHP,
          combo: 0,
          activeEnemyAttack: null,
          gameState:
            playerHP === 0
              ? 'result'
              : state.gameState,
          roundResult:
            playerHP === 0
              ? 'lose'
              : state.roundResult,
          lastCombatResult:
            playerHP === 0
              ? 'player defeated'
              : 'enemy hit',
        }
      }

      return {}
    }),

  setMotionDebug: (motionDebug) =>
    set({ motionDebug }),

  setPipelineDiagnostics: (pipelineDiagnostics) =>
    set({ pipelineDiagnostics }),

  resetMotionDetector: (
    reason = 'manual_reset'
  ) =>
    set((state) => ({
      motionEvents: [],
      motionDebug: null,
      ...getMotionReset(state, reason),
    })),

  resetGame: () =>
    set((state) => ({
      ...initialGameState,
      ...getMotionReset(
        state,
        'game_reset'
      ),
    })),
}))
