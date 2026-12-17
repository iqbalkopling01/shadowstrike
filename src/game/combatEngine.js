import {
  COMBO_BONUS,
  CROSS_SCORE,
  JAB_SCORE,
} from '../store/constants'

const SCORE_BY_ACTION = {
  jab: JAB_SCORE,
  cross: CROSS_SCORE,
}

const VALID_HIT_STATES = [
  'open',
  'recover',
  'stunned',
]

const PUNCH_ACTIONS = [
  'jab',
  'cross',
]

const SLIP_ACTIONS = [
  'slipLeft',
  'slipRight',
]

export function resolvePlayerAction(
  action,
  state
) {
  if (PUNCH_ACTIONS.includes(action.type)) {
    const nextAttempts =
      state.totalAttempts + 1

    if (state.enemyState === 'guard') {
      return {
        type: 'playerAttack',
        action: action.type,
        outcome: 'blocked',
        damage: 0,
        scoreGain: 0,
        nextCombo: 0,
        totalAttempts: nextAttempts,
        successHits: state.successHits,
      }
    }

    if (!VALID_HIT_STATES.includes(state.enemyState)) {
      return {
        type: 'playerAttack',
        action: action.type,
        outcome: 'miss',
        damage: 0,
        scoreGain: 0,
        nextCombo: 0,
        totalAttempts: nextAttempts,
        successHits: state.successHits,
      }
    }

    const nextCombo =
      state.combo + 1

    const scoreGain =
      (SCORE_BY_ACTION[action.type] ?? 0) +
      Math.max(
        0,
        nextCombo - 1
      ) * COMBO_BONUS

    return {
      type: 'playerAttack',
      action: action.type,
      outcome: 'hit',
      damage: action.damage,
      scoreGain,
      nextCombo,
      totalAttempts: nextAttempts,
      successHits: state.successHits + 1,
    }
  }

  if (SLIP_ACTIONS.includes(action.type)) {
    const activeAttack =
      state.activeEnemyAttack

    if (
      activeAttack &&
      !activeAttack.dodged &&
      activeAttack.requiredDodge === action.type
    ) {
      return {
        type: 'playerDefense',
        action: action.type,
        outcome: 'dodged',
        activeEnemyAttack: {
          ...activeAttack,
          dodged: true,
        },
      }
    }

    return {
      type: 'playerDefense',
      action: action.type,
      outcome: activeAttack ? 'wrongSlip' : 'slip',
      activeEnemyAttack: activeAttack,
    }
  }

  return {
    type: 'unknown',
    action: action.type,
    outcome: 'ignored',
  }
}
