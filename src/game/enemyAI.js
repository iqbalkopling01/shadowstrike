import {
  ENEMY_ATTACK_DAMAGE,
  ENEMY_ATTACK_DURATION,
  ENEMY_GUARD_DURATION,
  ENEMY_IDLE_DURATION,
  ENEMY_OPEN_DURATION,
  ENEMY_RECOVER_DURATION,
  ENEMY_WINDUP_DURATION,
} from '../store/constants'

const ENEMY_ATTACK = {
  type: 'hookLeft',
  requiredDodge: 'slipRight',
  damage: ENEMY_ATTACK_DAMAGE,
}

export function createEnemyAI() {
  let enemyState = 'idle'
  let enteredAt = 0
  let attackId = 0

  function transition(
    nextState,
    timestamp,
    extra = {}
  ) {
    enemyState = nextState
    enteredAt = timestamp

    return {
      type: 'enemyTransition',
      enemyState,
      ...extra,
    }
  }

  return {
    start(timestamp = performance.now()) {
      enemyState = 'idle'
      enteredAt = timestamp
      attackId = 0

      return transition(
        'idle',
        timestamp
      )
    },

    reset() {
      enemyState = 'idle'
      enteredAt = 0
      attackId = 0
    },

    update(
      timestamp,
      snapshot
    ) {
      if (
        snapshot.gameState !== 'playing' ||
        snapshot.playerHP <= 0 ||
        snapshot.enemyHP <= 0
      ) {
        return []
      }

      const elapsed =
        timestamp - enteredAt

      if (
        enemyState === 'idle' &&
        elapsed >= ENEMY_IDLE_DURATION
      ) {
        return [
          transition(
            'open',
            timestamp
          ),
        ]
      }

      if (
        enemyState === 'open' &&
        elapsed >= ENEMY_OPEN_DURATION
      ) {
        return [
          transition(
            'guard',
            timestamp
          ),
        ]
      }

      if (
        enemyState === 'guard' &&
        elapsed >= ENEMY_GUARD_DURATION
      ) {
        return [
          transition(
            'windup',
            timestamp,
            {
              windupAttack:
                ENEMY_ATTACK.type,
            }
          ),
        ]
      }

      if (
        enemyState === 'windup' &&
        elapsed >= ENEMY_WINDUP_DURATION
      ) {
        attackId += 1

        return [
          transition(
            'attack',
            timestamp,
            {
              activeEnemyAttack: {
                ...ENEMY_ATTACK,
                id: attackId,
                startedAt: timestamp,
                endsAt:
                  timestamp + ENEMY_ATTACK_DURATION,
                dodged: false,
              },
            }
          ),
        ]
      }

      if (
        enemyState === 'attack' &&
        elapsed >= ENEMY_ATTACK_DURATION
      ) {
        return [
          {
            type: 'enemyAttackResolved',
          },
          transition(
            'recover',
            timestamp
          ),
        ]
      }

      if (
        enemyState === 'recover' &&
        elapsed >= ENEMY_RECOVER_DURATION
      ) {
        return [
          transition(
            'idle',
            timestamp
          ),
        ]
      }

      return []
    },
  }
}
