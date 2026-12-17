import {
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react'

import {
  CALIBRATION_PHASES,
  CALIBRATION_SCENARIOS,
} from '../calibration/calibrationScenarios'

import {
  collectCalibrationEvent,
  collectCalibrationSample,
  createRepetitionCapture,
  evaluateCalibrationRepetition,
} from '../calibration/calibrationEngine'

import {
  buildCalibrationReport,
  downloadCalibrationReport,
} from '../calibration/calibrationExport'

import {
  summarizeCalibration,
} from '../calibration/calibrationStatistics'

import {
  formatMetric,
  getCalibrationReadiness,
} from '../calibration/calibrationDiagnostics'

import {
  useGameStore,
} from '../store/gameStore'

function getPhaseLabel(
  phase,
  remainingMs
) {
  if (phase === CALIBRATION_PHASES.COUNTDOWN) {
    return Math.max(
      1,
      Math.ceil(remainingMs / 1000)
    )
  }

  if (phase === CALIBRATION_PHASES.RECORDING) {
    return 'GO'
  }

  return phase
}

function getNow() {
  return window.performance.now()
}

export default function CalibrationPanel({
  onClose,
}) {
  const {
    motionDebug,
    motionEvents,
    pipelineDiagnostics,
    resetMotionDetector,
  } = useGameStore()

  const [phase, setPhase] =
    useState(CALIBRATION_PHASES.INSTRUCTIONS)
  const [scenarioIndex, setScenarioIndex] =
    useState(0)
  const [repetition, setRepetition] =
    useState(1)
  const [remainingMs, setRemainingMs] =
    useState(0)
  const [results, setResults] =
    useState([])
  const [latestResult, setLatestResult] =
    useState(null)
  const [mirroringStatus] =
    useState('CHECK MANUALLY: raise left, then right')
  const captureRef =
    useRef(null)
  const consumedEventCountRef =
    useRef(0)
  const animationIdRef =
    useRef(null)

  const scenario =
    CALIBRATION_SCENARIOS[scenarioIndex]
  const preflight =
    getCalibrationReadiness({
      motionDebug,
      diagnostics: pipelineDiagnostics,
      scenarioId: scenario.id,
    })
  const summary =
    useMemo(
      () => summarizeCalibration(results),
      [results]
    )

  useEffect(() => {
    return () => {
      cancelAnimationFrame(animationIdRef.current)
    }
  }, [])

  useEffect(() => {
    if (phase !== CALIBRATION_PHASES.RECORDING) {
      return
    }

    const capture =
      captureRef.current

    if (capture) {
      collectCalibrationSample(
        capture,
        motionDebug,
        performance.now()
      )
    }
  }, [
    motionDebug,
    phase,
  ])

  useEffect(() => {
    if (phase !== CALIBRATION_PHASES.RECORDING) {
      consumedEventCountRef.current =
        motionEvents.length
      return
    }

    const newEvents =
      motionEvents.slice(consumedEventCountRef.current)
    consumedEventCountRef.current =
      motionEvents.length

    for (const event of newEvents) {
      collectCalibrationEvent(
        captureRef.current,
        event,
        event.receivedAt ?? performance.now()
      )
    }
  }, [
    motionEvents,
    phase,
  ])

  function startCountdown() {
    if (!preflight.ok) {
      return
    }

    resetMotionDetector('repetition_countdown_start')
    setLatestResult(null)
    setPhase(CALIBRATION_PHASES.COUNTDOWN)
    setRemainingMs(scenario.countdownMs)
    runTimer(
      scenario.countdownMs,
      () => {
        startRecording()
      }
    )
  }

  function startRecording() {
    resetMotionDetector('repetition_recording_start')
    consumedEventCountRef.current =
      0
    captureRef.current =
      createRepetitionCapture(
        scenario,
        repetition,
        getNow()
      )
    setPhase(CALIBRATION_PHASES.RECORDING)
    setRemainingMs(scenario.captureMs)
    runTimer(
      scenario.captureMs,
      () => {
        finishRecording()
      }
    )
  }

  function finishRecording() {
    setPhase(CALIBRATION_PHASES.EVALUATING)

    const result =
      evaluateCalibrationRepetition(
        scenario,
        captureRef.current,
        performance.now()
      )

    setResults((current) => [
      ...current,
      result,
    ])
    setLatestResult(result)
    setPhase(CALIBRATION_PHASES.RESULT)
  }

  function runTimer(
    duration,
    onComplete
  ) {
    cancelAnimationFrame(animationIdRef.current)
    const startedAt =
      performance.now()

    function tick(now) {
      const elapsed =
        now - startedAt
      const nextRemaining =
        Math.max(
          0,
          duration - elapsed
        )

      setRemainingMs(nextRemaining)

      if (elapsed >= duration) {
        onComplete()
        return
      }

      animationIdRef.current =
        requestAnimationFrame(tick)
    }

    animationIdRef.current =
      requestAnimationFrame(tick)
  }

  function nextStep() {
    resetMotionDetector('scenario_next')

    if (repetition < scenario.repetitions) {
      setRepetition((value) => value + 1)
      setPhase(CALIBRATION_PHASES.INSTRUCTIONS)
      return
    }

    if (scenarioIndex < CALIBRATION_SCENARIOS.length - 1) {
      setScenarioIndex((value) => value + 1)
      setRepetition(1)
      setPhase(CALIBRATION_PHASES.INSTRUCTIONS)
      return
    }

    setPhase(CALIBRATION_PHASES.COMPLETED)
  }

  function skipScenario() {
    resetMotionDetector('scenario_skip')
    if (scenarioIndex < CALIBRATION_SCENARIOS.length - 1) {
      setScenarioIndex((value) => value + 1)
      setRepetition(1)
      setLatestResult(null)
      setPhase(CALIBRATION_PHASES.INSTRUCTIONS)
    } else {
      setPhase(CALIBRATION_PHASES.COMPLETED)
    }
  }

  function repeatScenario() {
    resetMotionDetector('scenario_repeat')
    setRepetition(1)
    setLatestResult(null)
    setPhase(CALIBRATION_PHASES.INSTRUCTIONS)
  }

  function abortCalibration() {
    cancelAnimationFrame(animationIdRef.current)
    setPhase(CALIBRATION_PHASES.PAUSED)
    onClose()
  }

  function exportReport() {
    const report =
      buildCalibrationReport({
        results,
        pipelineDiagnostics,
        environment: {
          viewportWidth: window.innerWidth,
          viewportHeight: window.innerHeight,
          userAgent: navigator.userAgent,
          cameraWidth:
            pipelineDiagnostics?.videoWidth ?? null,
          cameraHeight:
            pipelineDiagnostics?.videoHeight ?? null,
          averagePoseFps:
            pipelineDiagnostics?.averagePoseFps ?? null,
        },
      })

    localStorage.setItem(
      'shadowstrike:lastCalibrationReport',
      JSON.stringify(report)
    )

    downloadCalibrationReport(report)
  }

  return (
    <div className="absolute inset-y-4 right-4 z-[70] flex w-[380px] max-w-[calc(100vw-2rem)] flex-col gap-3 overflow-y-auto rounded bg-zinc-950/90 p-4 text-sm text-white shadow-2xl backdrop-blur">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs uppercase tracking-wide text-cyan-200">
            Calibration Mode
          </p>
          <h2 className="text-lg font-bold">
            {scenario.id} {scenario.title}
          </h2>
        </div>
        <button
          type="button"
          onClick={abortCalibration}
          className="rounded bg-white/10 px-3 py-1 text-xs font-semibold"
        >
          Close
        </button>
      </div>

      <div className="rounded bg-white/10 p-3">
        <p>{scenario.instructions}</p>
        <p className="mt-2 text-white/70">
          Repetition {repetition} / {scenario.repetitions}
        </p>
        <p className="text-white/70">
          Expected: {scenario.expectedSequence?.join(' -> ') ?? scenario.expectedAction}
        </p>
      </div>

      <div className="grid grid-cols-2 gap-2 text-xs">
        <div className="rounded bg-white/10 p-2">
          <p className="text-white/50">Preflight</p>
          <p>{preflight.message}</p>
          <p className="text-white/50">{preflight.reason}</p>
        </div>
        <div className="rounded bg-white/10 p-2">
          <p className="text-white/50">Mirroring</p>
          <p>{mirroringStatus}</p>
        </div>
      </div>

      {pipelineDiagnostics && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded bg-white/10 p-3 text-xs">
          <span>cameraReady</span>
          <span>{String(pipelineDiagnostics.cameraReady)}</span>
          <span>trackingEnabled</span>
          <span>{String(pipelineDiagnostics.trackingEnabled)}</span>
          <span>webcamMounted</span>
          <span>{String(pipelineDiagnostics.webcamMounted)}</span>
          <span>pipelineStage</span>
          <span>{pipelineDiagnostics.initializationStage ?? '-'}</span>
          <span>failureStage</span>
          <span>{pipelineDiagnostics.failureStage ?? '-'}</span>
          <span>mediaDevices</span>
          <span>{String(pipelineDiagnostics.mediaDevicesAvailable)}</span>
          <span>getUserMediaCalled</span>
          <span>{String(pipelineDiagnostics.getUserMediaCalled)}</span>
          <span>permission</span>
          <span>{pipelineDiagnostics.permissionState ?? 'unknown'}</span>
          <span>streamActive</span>
          <span>{String(pipelineDiagnostics.streamActive)}</span>
          <span>trackState</span>
          <span>{pipelineDiagnostics.streamTrackReadyState ?? 'N/A'}</span>
          <span>metadataLoaded</span>
          <span>{String(pipelineDiagnostics.metadataLoaded)}</span>
          <span>videoPlaying</span>
          <span>{String(pipelineDiagnostics.videoPlaying)}</span>
          <span>videoReadyState</span>
          <span>{pipelineDiagnostics.videoReadyState}</span>
          <span>videoSize</span>
          <span>
            {pipelineDiagnostics.videoWidth}x{pipelineDiagnostics.videoHeight}
          </span>
          <span>poseModelReady</span>
          <span>{String(pipelineDiagnostics.poseModelReady)}</span>
          <span>poseLoopRunning</span>
          <span>{String(pipelineDiagnostics.poseLoopRunning)}</span>
          <span>inferenceCalls</span>
          <span>{pipelineDiagnostics.inferenceCallCount ?? 0}</span>
          <span>inferenceErrors</span>
          <span>{pipelineDiagnostics.inferenceErrorCount ?? 0}</span>
          <span>rawPoseCount</span>
          <span>{pipelineDiagnostics.rawPoseCount ?? 0}</span>
          <span>rawKeypoints</span>
          <span>{pipelineDiagnostics.rawKeypointCount ?? 0}</span>
          <span>normalizedKeypoints</span>
          <span>{pipelineDiagnostics.normalizedKeypointCount ?? 0}</span>
          <span>firstKeypoint</span>
          <span>
            {pipelineDiagnostics.firstKeypointName
              ? `${pipelineDiagnostics.firstKeypointName} (${formatMetric(pipelineDiagnostics.firstKeypointScore)})`
              : 'N/A'}
          </span>
          <span>firstXFinite</span>
          <span>{String(pipelineDiagnostics.firstKeypointXFinite)}</span>
          <span>firstYFinite</span>
          <span>{String(pipelineDiagnostics.firstKeypointYFinite)}</span>
          <span>coordinateUnits</span>
          <span>{pipelineDiagnostics.coordinateUnits ?? 'N/A'}</span>
          <span>rawFirstKeys</span>
          <span className="break-words">
            {pipelineDiagnostics.rawFirstKeypointKeys?.join(', ') || 'N/A'}
          </span>
          <span>rawFirstXYFinite</span>
          <span>
            {String(pipelineDiagnostics.rawFirstKeypointXFinite)} /
            {String(pipelineDiagnostics.rawFirstKeypointYFinite)}
          </span>
          <span>rawFirstConfidence</span>
          <span>
            {formatMetric(pipelineDiagnostics.rawFirstKeypointScore)} /
            {formatMetric(pipelineDiagnostics.rawFirstKeypointVisibility)}
          </span>
          <span>normalizedFirstXY</span>
          <span>
            {formatMetric(pipelineDiagnostics.normalizedFirstKeypointX)} /
            {formatMetric(pipelineDiagnostics.normalizedFirstKeypointY)}
          </span>
          <span>normalizedFirstConfidence</span>
          <span>
            {formatMetric(pipelineDiagnostics.normalizedFirstKeypointScore)} /
            {formatMetric(pipelineDiagnostics.normalizedFirstKeypointVisibility)}
          </span>
          <span>poseStatus</span>
          <span>{pipelineDiagnostics.pipelineStatus ?? '-'}</span>
          <span className="col-span-2 break-words text-white/70">
            names: {pipelineDiagnostics.availableKeypointNames?.join(', ') || 'N/A'}
          </span>
          <span>poseFrames</span>
          <span>{pipelineDiagnostics.poseFramesReceived}</span>
          <span>detectorFrames</span>
          <span>{pipelineDiagnostics.detectorFramesProcessed}</span>
          <span>lastPoseAt</span>
          <span>{Math.round(pipelineDiagnostics.lastPoseFrameAt ?? 0)}</span>
          <span>lastDetectorAt</span>
          <span>{Math.round(pipelineDiagnostics.lastDetectorFrameAt ?? 0)}</span>
          <span>lastDebugAt</span>
          <span>{Math.round(pipelineDiagnostics.lastMotionDebugAt ?? 0)}</span>
          <span>averagePoseFps</span>
          <span>{formatMetric(pipelineDiagnostics.averagePoseFps)}</span>
          <span>landmarks</span>
          <span>{pipelineDiagnostics.landmarkCount}</span>
          <span>requiredValid</span>
          <span>{String(pipelineDiagnostics.requiredLandmarksValid)}</span>
          <span>invalidReason</span>
          <span>{pipelineDiagnostics.trackingInvalidReason ?? '-'}</span>
          <span>leftShoulder</span>
          <span>{formatMetric(pipelineDiagnostics.landmarkVisibility?.left_shoulder)}</span>
          <span>rightShoulder</span>
          <span>{formatMetric(pipelineDiagnostics.landmarkVisibility?.right_shoulder)}</span>
          <span>leftElbow</span>
          <span>{formatMetric(pipelineDiagnostics.landmarkVisibility?.left_elbow)}</span>
          <span>rightElbow</span>
          <span>{formatMetric(pipelineDiagnostics.landmarkVisibility?.right_elbow)}</span>
          <span>leftWrist</span>
          <span>{formatMetric(pipelineDiagnostics.landmarkVisibility?.left_wrist)}</span>
          <span>rightWrist</span>
          <span>{formatMetric(pipelineDiagnostics.landmarkVisibility?.right_wrist)}</span>
          <span>leftHip</span>
          <span>{formatMetric(pipelineDiagnostics.landmarkVisibility?.left_hip)}</span>
          <span>rightHip</span>
          <span>{formatMetric(pipelineDiagnostics.landmarkVisibility?.right_hip)}</span>
          <span>resetToken</span>
          <span>{pipelineDiagnostics.motionResetToken}</span>
          <span>calibrationOpen</span>
          <span>{String(pipelineDiagnostics.calibrationOpen)}</span>
          <span>lastResetReason</span>
          <span>{pipelineDiagnostics.lastMotionResetReason ?? '-'}</span>
          <span>scenarioState</span>
          <span>{phase}</span>
        </div>
      )}

      <div className="rounded bg-black/40 p-4 text-center">
        <p className="text-xs uppercase tracking-wide text-white/50">
          Phase
        </p>
        <p className="text-5xl font-black">
          {getPhaseLabel(
            phase,
            remainingMs
          )}
        </p>
        {phase === CALIBRATION_PHASES.RECORDING && (
          <p className="mt-2 text-cyan-200">
            Perform the motion now
          </p>
        )}
      </div>

      {motionDebug && (
        <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded bg-white/10 p-3 text-xs">
          <span>Guard</span>
          <span>
            {motionDebug.leftInGuard ? 'L' : '-'}
            /
            {motionDebug.rightInGuard ? 'R' : '-'}
          </span>
          <span>Action</span>
          <span>{motionDebug.lastDetectedAction ?? '-'}</span>
          <span>Reject</span>
          <span>{motionDebug.leftRejectReason ?? motionDebug.rightRejectReason ?? '-'}</span>
          <span>Torso</span>
          <span>{motionDebug.torsoRotation ?? '-'}</span>
        </div>
      )}

      {latestResult && (
        <div className="rounded bg-white/10 p-3">
          <p className="font-bold">
            {latestResult.finalResult}
          </p>
          <p className="text-white/70">
            Detected: {latestResult.detectedActions.join(', ') || 'none'}
          </p>
          <p className="text-white/70">
            Tracking: {Math.round(latestResult.trackingValidPercentage * 100)}%
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={startCountdown}
          disabled={
            !preflight.ok ||
            phase === CALIBRATION_PHASES.COUNTDOWN ||
            phase === CALIBRATION_PHASES.RECORDING
          }
          className="rounded bg-cyan-300 px-3 py-2 font-bold text-black disabled:opacity-40"
        >
          Start Rep
        </button>
        <button
          type="button"
          onClick={nextStep}
          className="rounded bg-white px-3 py-2 font-bold text-black"
        >
          Next
        </button>
        <button
          type="button"
          onClick={repeatScenario}
          className="rounded bg-white/10 px-3 py-2 font-bold"
        >
          Repeat
        </button>
        <button
          type="button"
          onClick={skipScenario}
          className="rounded bg-white/10 px-3 py-2 font-bold"
        >
          Skip
        </button>
      </div>

      <div className="rounded bg-white/10 p-3 text-xs">
        <p>Total reps: {summary.totalRepetitions}</p>
        <p>Passed: {summary.passed}</p>
        <p>False positives: {summary.falsePositives}</p>
        <p>False negatives: {summary.falseNegatives}</p>
        <p>Duplicates: {summary.duplicates}</p>
        <p>Most common reject: {summary.mostCommonRejectReason ?? '-'}</p>
      </div>

      <button
        type="button"
          onClick={exportReport}
          disabled={!pipelineDiagnostics}
        className="rounded bg-emerald-300 px-3 py-2 font-bold text-black disabled:opacity-40"
      >
        Export Pipeline Diagnostic
      </button>

      <p className="text-xs text-white/50">
        Local only. No video, images, raw camera frames, names, or uploads.
      </p>
    </div>
  )
}
