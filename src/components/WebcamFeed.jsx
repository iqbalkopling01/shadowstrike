import {
  useEffect,
  useRef,
} from 'react'

import {
  acquirePoseDetector,
  detectPose,
  isPoseModelReady,
  releasePoseDetector,
} from '../pose/poseDetector'

import {
  createMotionDetector,
} from '../pose/motionDetector'

import {
  getLandmarkStatus,
  buildPoseDiagnosticSnapshot,
  getCameraErrorReason,
  getCameraReady,
  getPipelineErrorReason,
  isPoseStale,
} from '../calibration/calibrationDiagnostics'

import {
  normalizePoseResult,
} from '../pose/poseAdapter'

import {
  MOTION_THRESHOLDS,
} from '../store/constants'

import {
  useGameStore,
} from '../store/gameStore'

import {
  drawPose,
} from '../utils/drawPose'

import {
  waitForVideoDimensions,
  waitForVideoMetadata,
} from '../utils/videoReadiness'

export default function WebcamFeed({
  trackingEnabled = true,
}) {

  const videoRef = useRef(null)
  const canvasRef = useRef(null)
  const motionDetectorRef = useRef(null)
  const lastDebugUpdateRef = useRef(0)
  const poseFramesReceivedRef = useRef(0)
  const detectorFramesProcessedRef = useRef(0)
  const lastPoseFrameAtRef = useRef(0)
  const lastDetectorFrameAtRef = useRef(0)
  const lastMotionDebugAtRef = useRef(0)
  const pipelineStartedAtRef = useRef(0)
  const motionResetTokenRef = useRef(0)
  const calibrationOpenRef = useRef(false)
  const registerPlayerAction =
    useGameStore((state) => state.registerPlayerAction)
  const setMotionDebug =
    useGameStore((state) => state.setMotionDebug)
  const setPipelineDiagnostics =
    useGameStore((state) => state.setPipelineDiagnostics)
  const motionResetToken =
    useGameStore((state) => state.motionResetToken)
  const calibrationOpen =
    useGameStore((state) => state.calibrationOpen)

  useEffect(() => {
    motionResetTokenRef.current =
      motionResetToken
  }, [motionResetToken])

  useEffect(() => {
    calibrationOpenRef.current = calibrationOpen
  }, [calibrationOpen])

  useEffect(() => {
    motionDetectorRef.current?.reset()
    setMotionDebug(null)
    detectorFramesProcessedRef.current = 0
    lastDetectorFrameAtRef.current = 0
  }, [
    motionResetToken,
    setMotionDebug,
  ])

  useEffect(() => {

    let stream
    let animationId
    let isMounted = true
    let metadataLoaded = false
    let videoPlaying = false
    let cameraErrorReason = null
    let pipelineErrorReason = null
    let initializationStage = 'mounting'
    let failureStage = null
    let getUserMediaCalled = false
    let inferenceCallCount = 0
    let inferenceErrorCount = 0
    let rawPoseCount = 0
    let rawKeypointCount = 0
    let normalizedKeypointCount = 0
    let lastInferenceAt = 0
    let lastInferenceErrorAt = 0
    let lastInferenceError = null
    let poseDiagnosticSnapshot =
      buildPoseDiagnosticSnapshot({
        poseResult: null,
        normalizedPose: null,
        minScore:
          MOTION_THRESHOLDS.TRACKING.MIN_VISIBILITY,
      })
    let videoElement = null
    let hasPoseDetectorLease = false
    const readinessAbortController =
      new AbortController()

    function publishDiagnostics(
      pose,
      reason = null
    ) {
      const now =
        performance.now()
      const video =
        videoRef.current
      const keypoints =
        pose?.keypoints ?? []
      const landmarkStatus =
        getLandmarkStatus({
          keypoints,
          scenarioId: 'CAL-01',
          minScore: MOTION_THRESHOLDS.TRACKING.MIN_VISIBILITY,
        })
      const pipelineStatus =
        buildPoseDiagnosticSnapshot({
          poseResult: null,
          normalizedPose: pose,
          minScore:
            MOTION_THRESHOLDS.TRACKING.MIN_VISIBILITY,
          detectorFrames:
            detectorFramesProcessedRef.current,
        }).pipelineStatus
      const snapshot = {
        ...poseDiagnosticSnapshot,
        pipelineStatus:
          poseDiagnosticSnapshot.pipelineStatus ??
          pipelineStatus,
      }
      const streamActive =
        Boolean(
          stream &&
          stream
            .getVideoTracks()
            .some((track) => track.readyState === 'live')
        )
      const videoWidth =
        video?.videoWidth ?? 0
      const videoHeight =
        video?.videoHeight ?? 0
      const videoReadyState =
        video?.readyState ?? 0
      const pipelineElapsedSeconds =
        pipelineStartedAtRef.current
          ? Math.max(
              0.001,
              (now - pipelineStartedAtRef.current) / 1000
            )
          : null

      setPipelineDiagnostics({
        trackingEnabled,
        webcamMounted: true,
        initializationStage,
        failureStage,
        mediaDevicesAvailable:
          Boolean(navigator.mediaDevices?.getUserMedia),
        getUserMediaCalled,
        permissionState:
          cameraErrorReason
            ? 'denied_or_failed'
            : streamActive
              ? 'granted'
              : 'unknown',
        streamActive,
        streamTrackReadyState:
          stream?.getVideoTracks()[0]?.readyState ?? null,
        videoElementAvailable:
          Boolean(video),
        metadataLoaded,
        videoPlaying,
        videoReadyState,
        videoWidth,
        videoHeight,
        cameraReady:
          getCameraReady({
            streamActive,
            videoElementAvailable: Boolean(video),
            metadataLoaded,
            videoReadyState,
            videoWidth,
            videoHeight,
          }),
        poseModelReady:
          isPoseModelReady(),
        poseLoopRunning:
          Boolean(animationId),
        inferenceCallCount,
        inferenceErrorCount,
        lastInferenceError,
        rawPoseCount:
          snapshot.rawPoseCount ?? rawPoseCount,
        rawKeypointCount:
          snapshot.rawKeypointCount ?? rawKeypointCount,
        normalizedKeypointCount:
          snapshot.normalizedKeypointCount ?? normalizedKeypointCount,
        firstKeypointName:
          snapshot.firstKeypointName,
        firstKeypointScore:
          snapshot.firstKeypointScore,
        firstKeypointXFinite:
          snapshot.firstKeypointXFinite,
        firstKeypointYFinite:
          snapshot.firstKeypointYFinite,
        firstKeypointZFinite:
          snapshot.firstKeypointZFinite,
        firstKeypointVisibility:
          snapshot.firstKeypointVisibility,
        rawFirstKeypointKeys:
          snapshot.rawFirstKeypointKeys,
        rawFirstKeypointName:
          snapshot.rawFirstKeypointName,
        rawFirstKeypointXFinite:
          snapshot.rawFirstKeypointXFinite,
        rawFirstKeypointYFinite:
          snapshot.rawFirstKeypointYFinite,
        rawFirstKeypointZFinite:
          snapshot.rawFirstKeypointZFinite,
        rawFirstKeypointScore:
          snapshot.rawFirstKeypointScore,
        rawFirstKeypointVisibility:
          snapshot.rawFirstKeypointVisibility,
        normalizedFirstKeypointKeys:
          snapshot.normalizedFirstKeypointKeys,
        normalizedFirstKeypointX:
          snapshot.normalizedFirstKeypointX,
        normalizedFirstKeypointY:
          snapshot.normalizedFirstKeypointY,
        normalizedFirstKeypointZ:
          snapshot.normalizedFirstKeypointZ,
        normalizedFirstKeypointScore:
          snapshot.normalizedFirstKeypointScore,
        normalizedFirstKeypointVisibility:
          snapshot.normalizedFirstKeypointVisibility,
        coordinateUnits:
          snapshot.coordinateUnits,
        availableKeypointNames:
          snapshot.availableKeypointNames,
        requiredLandmarkPresence:
          snapshot.requiredLandmarkPresence,
        requiredLandmarkScore:
          snapshot.requiredLandmarkScore,
        requiredLandmarkCoordinatesFinite:
          snapshot.requiredLandmarkCoordinatesFinite,
        requiredLandmarkConfidenceFinite:
          snapshot.requiredLandmarkConfidenceFinite,
        pipelineStatus:
          snapshot.pipelineStatus,
        firstNormalizedKeypoint:
          keypoints[0]
            ? {
                name: keypoints[0].name ?? null,
                score: keypoints[0].score ?? null,
              }
            : null,
        lastInferenceAt,
        lastInferenceErrorAt,
        averagePoseFps:
          pipelineElapsedSeconds
            ? Number((
                poseFramesReceivedRef.current /
                pipelineElapsedSeconds
              ).toFixed(2))
            : null,
        poseFramesReceived:
          poseFramesReceivedRef.current,
        detectorFramesProcessed:
          detectorFramesProcessedRef.current,
        lastPoseFrameAt:
          lastPoseFrameAtRef.current,
        lastDetectorFrameAt:
          lastDetectorFrameAtRef.current,
        lastMotionDebugAt:
          lastMotionDebugAtRef.current,
        landmarkCount:
          keypoints.length,
        requiredLandmarksValid:
          snapshot.requiredLandmarksValid ??
          landmarkStatus.valid,
        missingLandmarks:
          landmarkStatus.missing,
        trackingInvalidReason:
          pipelineErrorReason ??
          reason ??
          snapshot.pipelineStatus ??
          landmarkStatus.reason,
        landmarkVisibility:
          landmarkStatus.visibility,
        poseFrameStale:
          isPoseStale(
            lastPoseFrameAtRef.current,
            now
          ),
        motionResetToken:
          motionResetTokenRef.current,
        lastMotionResetReason:
          useGameStore.getState().lastMotionResetReason,
        calibrationOpen:
          calibrationOpenRef.current,
      })
    }

    async function init() {

      try {
        if (!trackingEnabled) {
          initializationStage = 'tracking_disabled'
          publishDiagnostics(
            null,
            'tracking_disabled'
          )
          return
        }

        initializationStage =
          'checking_media_devices'

        if (!navigator.mediaDevices?.getUserMedia) {
          throw new Error('media_devices_unavailable')
        }

        initializationStage =
          'requesting_camera'
        getUserMediaCalled = true

        stream =
          await navigator
            .mediaDevices
            .getUserMedia({
              video: {
                facingMode: 'user',
              },
              audio: false,
            })

        if (!isMounted) {
          stream
            .getTracks()
            .forEach((track) => track.stop())
          return
        }

        initializationStage =
          'video_element_ready'
        videoElement =
          videoRef.current

        if (!videoElement) {
          throw new Error('video_element_unavailable')
        }

        initializationStage = 'attaching_stream'
        videoElement.srcObject = stream
        initializationStage =
          'waiting_video_metadata'
        await waitForVideoMetadata(videoElement, {
          signal: readinessAbortController.signal,
        })
        metadataLoaded = true
        initializationStage = 'starting_video'
        await videoElement.play()
        videoPlaying = true
        initializationStage =
          'waiting_video_dimensions'
        await waitForVideoDimensions(videoElement, {
          signal: readinessAbortController.signal,
        })

        initializationStage =
          'initializing_pose_model'
        await acquirePoseDetector()
        hasPoseDetectorLease = true

        if (!isMounted) {
          releasePoseDetector()
          hasPoseDetectorLease = false
          return
        }

        motionDetectorRef.current =
          createMotionDetector()

        const canvasCtx =
          canvasRef.current.getContext('2d')

        const canvas =
          canvasRef.current

        canvas.width =
          window.innerWidth

        canvas.height =
          window.innerHeight

        initializationStage =
          'starting_pose_loop'
        pipelineStartedAtRef.current = performance.now()
        publishDiagnostics(null)

        async function render() {
          if (
            !isMounted ||
            !videoRef.current ||
            !trackingEnabled
          ) {
            return
          }

          if (
            videoRef.current.videoWidth === 0 ||
            videoRef.current.videoHeight === 0
          ) {
            initializationStage =
              'video_dimensions_lost'
            publishDiagnostics(
              null,
              'video_dimensions_zero'
            )
            animationId =
              requestAnimationFrame(render)
            return
          }

          let poseResult

          try {
            initializationStage =
              'running_inference'
            inferenceCallCount += 1
            lastInferenceAt = performance.now()
            poseResult = await detectPose(
              videoRef.current
            )

            if (!isMounted) {
              return
            }
          } catch (error) {
            if (!isMounted) {
              return
            }

            inferenceErrorCount += 1
            lastInferenceErrorAt = performance.now()
            pipelineErrorReason =
              getPipelineErrorReason(
                error,
                'running_inference'
              )
            lastInferenceError =
              String(
                error?.message ??
                pipelineErrorReason
              ).slice(0, 200)
            failureStage =
              'running_inference'
            initializationStage =
              'inference_failed'
            publishDiagnostics(
              null,
              pipelineErrorReason
            )
            return
          }

          rawPoseCount =
            Array.isArray(poseResult)
              ? poseResult.length
              : poseResult
                ? 1
                : 0

          initializationStage =
            'normalizing_pose_result'
          const pose =
            normalizePoseResult(poseResult)
          normalizedKeypointCount =
            pose.keypoints.length
          const now =
            performance.now()
          const shouldUpdateDebug =
            now - lastDebugUpdateRef.current >=
            MOTION_THRESHOLDS.DEBUG.UPDATE_MS

          if (pose.keypoints.length) {
            poseFramesReceivedRef.current += 1
            lastPoseFrameAtRef.current = now

            const events =
              motionDetectorRef
                .current
                ?.update(pose) ?? []
            detectorFramesProcessedRef.current += 1
            lastDetectorFrameAtRef.current = now
            initializationStage =
              'motion_detector_processed'

            for (const event of events) {
              registerPlayerAction(event)
            }

            if (shouldUpdateDebug) {
              lastDebugUpdateRef.current = now

              setMotionDebug(
                motionDetectorRef
                  .current
                  ?.getDebug() ?? null
              )
              lastMotionDebugAtRef.current = now
            }
          }

          poseDiagnosticSnapshot =
            buildPoseDiagnosticSnapshot({
              poseResult,
              normalizedPose: pose,
              minScore:
                MOTION_THRESHOLDS.TRACKING.MIN_VISIBILITY,
              detectorFrames:
                detectorFramesProcessedRef.current,
            })
          rawKeypointCount =
            poseDiagnosticSnapshot.rawKeypointCount

          if (shouldUpdateDebug) {
            publishDiagnostics(
              pose,
              poseDiagnosticSnapshot.pipelineStatus
            )

            if (!pose.keypoints.length) {
              lastDebugUpdateRef.current = now
            }
          }

          drawPose(
            canvasCtx,
            pose.keypoints.length
              ? [pose]
              : []
          )

          animationId =
            requestAnimationFrame(render)
        }

        render()

      } catch (err) {
        if (
          !isMounted ||
          readinessAbortController.signal.aborted
        ) {
          return
        }

        pipelineErrorReason =
          getPipelineErrorReason(
            err,
            initializationStage
          )
        failureStage = initializationStage
        if (initializationStage === 'requesting_camera') {
          cameraErrorReason =
            getCameraErrorReason(err)
        }
        initializationStage =
          'initialization_failed'
        publishDiagnostics(
          null,
          pipelineErrorReason
        )
      }
    }

    init()

    return () => {
      isMounted = false
      readinessAbortController.abort()
      if (hasPoseDetectorLease) {
        releasePoseDetector()
      }

      motionDetectorRef.current?.reset()

      if (stream) {
        stream
          .getTracks()
          .forEach((track) => track.stop())
      }

      if (videoElement) {
        videoElement.srcObject = null
      }

      setPipelineDiagnostics({
        trackingEnabled: false,
        webcamMounted: false,
        streamActive: false,
        cameraReady: false,
        trackingInvalidReason: 'tracking_disabled',
      })

      cancelAnimationFrame(
        animationId
      )
    }

  }, [
    registerPlayerAction,
    setMotionDebug,
    setPipelineDiagnostics,
    trackingEnabled,
  ])

  return (
    <div className="relative w-full h-full overflow-hidden">

      <video
        ref={videoRef}
        autoPlay
        playsInline
        muted
        className="absolute inset-0 w-full h-full object-cover scale-x-[-1] z-0"
      />

      <canvas
        ref={canvasRef}
        className="absolute inset-0 w-full h-full scale-x-[-1] z-50 pointer-events-none"
      />

    </div>
  )
}
