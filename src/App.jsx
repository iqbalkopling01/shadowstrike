import {
  useEffect,
  useRef,
} from 'react'

import WebcamFeed from './components/WebcamFeed'
import CalibrationPanel from './components/CalibrationPanel'
import EnemyArena from './components/EnemyArena'

import {
  createEnemyAI,
} from './game/enemyAI'

import {
  getTrackingEnabled,
} from './calibration/calibrationDiagnostics'

import {
  useGameStore,
} from './store/gameStore'

export default function App() {
  const {
    gameState,
    playerHP,
    enemyHP,
    score,
    combo,
    timeLeft,
    roundResult,
    totalAttempts,
    successHits,
    lastAction,
    enemyState,
    activeEnemyAttack,
    lastCombatResult,
    motionDebug,
    calibrationOpen,
    openCalibration,
    closeCalibration,
    startRound,
    resetGame,
  } = useGameStore()
  const enemyAIRef = useRef(null)

  const accuracy =
    totalAttempts > 0
      ? Math.round((successHits / totalAttempts) * 100)
      : 0
  const trackingEnabled =
    getTrackingEnabled({
      gameState,
      calibrationModeActive: calibrationOpen,
    })

  useEffect(() => {
    if (gameState !== 'playing') {
      enemyAIRef.current?.reset()
      return undefined
    }

    enemyAIRef.current =
      createEnemyAI()

    let animationId
    let isRunning = true
    let previousTimestamp = null

    const initialEvent =
      enemyAIRef.current.start()

    useGameStore
      .getState()
      .applyEnemyAIEvent(initialEvent)

    function tick(timestamp) {
      if (!isRunning) {
        return
      }

      const deltaMs =
        previousTimestamp === null
          ? 0
          : timestamp - previousTimestamp

      previousTimestamp = timestamp

      useGameStore
        .getState()
        .advanceRound(deltaMs)

      const snapshot =
        useGameStore.getState()

      if (snapshot.gameState !== 'playing') {
        return
      }

      const events =
        enemyAIRef
          .current
          .update(
            timestamp,
            snapshot
          )

      for (const event of events) {
        useGameStore
          .getState()
          .applyEnemyAIEvent(event)
      }

      animationId =
        requestAnimationFrame(tick)
    }

    animationId =
      requestAnimationFrame(tick)

    return () => {
      isRunning = false
      enemyAIRef.current?.reset()
      cancelAnimationFrame(animationId)
    }
  }, [gameState])

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden">
      {trackingEnabled && (
        <WebcamFeed
          trackingEnabled={trackingEnabled}
        />
      )}

      <EnemyArena
        enemyState={enemyState}
        activeEnemyAttack={activeEnemyAttack}
      />

      <div className="absolute inset-x-0 top-0 z-[60] p-4 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4 rounded bg-black/60 p-4 backdrop-blur">
          <div>
            <p className="text-xs uppercase tracking-wide text-white/60">
              Player
            </p>
            <p className="text-2xl font-bold">
              {playerHP} HP
            </p>
          </div>

          <div className="text-center">
            <p className="text-xs uppercase tracking-wide text-white/60">
              Score
            </p>
            <p className="text-3xl font-bold">
              {score}
            </p>
            <p className="text-sm text-white/70">
              Combo {combo} | Accuracy {accuracy}%
            </p>
            <p className="text-sm text-white/70">
              Enemy {enemyState} | {lastCombatResult}
            </p>
            <p className="text-sm text-white/70">
              Time {Math.ceil(timeLeft)}s
            </p>
            {activeEnemyAttack && (
              <p className="text-sm font-semibold text-rose-300">
                {activeEnemyAttack.type} needs {activeEnemyAttack.requiredDodge}
              </p>
            )}
            {lastAction && (
              <p className="mt-1 text-sm font-semibold text-cyan-300">
                {lastAction}
              </p>
            )}
          </div>

          <div className="text-right">
            <p className="text-xs uppercase tracking-wide text-white/60">
              Enemy
            </p>
            <p className="text-2xl font-bold">
              {enemyHP} HP
            </p>
          </div>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-8 z-[60] flex justify-center">
        <div className="flex gap-3">
          {gameState === 'playing' ? (
            <button
              type="button"
              onClick={resetGame}
              className="rounded bg-white px-5 py-3 font-bold text-black"
            >
              Reset
            </button>
          ) : (
            <button
              type="button"
              onClick={startRound}
              className="rounded bg-cyan-300 px-5 py-3 font-bold text-black"
            >
              Start Round
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              openCalibration()
            }}
            className="rounded bg-emerald-300 px-5 py-3 font-bold text-black"
          >
            Calibration Mode
          </button>
        </div>
      </div>

      {motionDebug && (
        <div className="absolute bottom-4 left-4 z-[60] max-w-xs rounded bg-black/65 p-3 text-xs text-white/80 backdrop-blur">
          <div className="grid grid-cols-2 gap-x-4 gap-y-1">
            <span>Left</span>
            <span>{motionDebug.leftHandState}</span>
            <span>Right</span>
            <span>{motionDebug.rightHandState}</span>
            <span>Elbow</span>
            <span>
              {motionDebug.leftElbowAngle}/{motionDebug.rightElbowAngle}
            </span>
            <span>Speed</span>
            <span>
              {motionDebug.leftWristVelocity}/{motionDebug.rightWristVelocity}
            </span>
            <span>Extend</span>
            <span>
              {motionDebug.leftExtensionRatio}/{motionDebug.rightExtensionRatio}
            </span>
            <span>Torso</span>
            <span>{motionDebug.torsoRotation}</span>
            <span>Forward</span>
            <span>
              {motionDebug.leftForwardDisplacement}/{motionDebug.rightForwardDisplacement}
            </span>
            <span>Lateral</span>
            <span>
              {motionDebug.leftLateralRatio}/{motionDebug.rightLateralRatio}
            </span>
            <span>Guard</span>
            <span>
              {motionDebug.leftInGuard ? 'L' : '-'}
              /
              {motionDebug.rightInGuard ? 'R' : '-'}
            </span>
            <span>Reject</span>
            <span>
              {motionDebug.leftRejectReason ??
                motionDebug.rightRejectReason ??
                '-'}
            </span>
          </div>
        </div>
      )}

      {calibrationOpen && (
        <CalibrationPanel
          onClose={() => {
            closeCalibration()
          }}
        />
      )}

      {gameState === 'result' && (
        <div className="absolute inset-0 z-[80] flex items-center justify-center bg-black/75 p-6 text-center text-white">
          <div className="max-w-sm rounded bg-zinc-950/90 p-6">
            <p className="text-xs uppercase tracking-wide text-white/60">
              Round Complete
            </p>
            <p className="mt-2 text-4xl font-black uppercase">
              {roundResult ?? 'draw'}
            </p>
            <p className="mt-2 text-white/70">
              {lastCombatResult}
            </p>
            <button
              type="button"
              onClick={resetGame}
              className="mt-5 rounded bg-white px-4 py-2 font-bold text-black"
            >
              Return to Menu
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
