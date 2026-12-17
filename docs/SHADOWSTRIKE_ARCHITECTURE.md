# ShadowStrike Architecture

Tanggal audit: 12 Juli 2026. Dokumentasi ini menggambarkan kode aktif, termasuk perubahan lokal yang belum di-commit.

## Purpose And Stack

ShadowStrike adalah game shadowboxing single-player berbasis browser. Stack aktual: React 19, Vite 5, JavaScript ESM, Zustand 5, TensorFlow.js WebGL, `@tensorflow-models/pose-detection` 2.1.3 (BlazePose TFJS Lite), HTML video/canvas, Tailwind CSS, dan Vitest. `@mediapipe/drawing_utils` terpasang tetapi tidak diimpor oleh `src`.

## Repository Map

| Area | Files | Responsibility |
| --- | --- | --- |
| Entry | `src/main.jsx`, `src/App.jsx` | React root, game shell, enemy loop, HUD, calibration entry |
| Webcam | `src/components/WebcamFeed.jsx` | Stream/video lifecycle, inference loop, diagnostics, pose drawing |
| Pose | `src/pose/poseDetector.js`, `poseAdapter.js`, `motionDetector.js` | TFJS detector, output normalization, biomechanical FSM |
| Store | `src/store/gameStore.js`, `constants.js` | Runtime, combat, debug, calibration flags, reset token |
| Calibration | `src/calibration/*`, `CalibrationPanel.jsx` | Scenario/repetition capture, statistics, export, diagnostics UI |
| Game | `src/game/combatEngine.js`, `enemyAI.js` | Hit/dodge resolution and enemy finite-state machine |
| Tests | `src/**/__tests__/*` | Pure unit, synthetic sequence, store, calibration tests |

`src/assets/hero.png`, `src/assets/vite.svg`, `GAME_WIDTH`, `GAME_HEIGHT`, legacy standalone punch constants, `warmupMs`, `cooldownMs`, `createCalibrationSession`, `getCombatEnabled`, `damageEnemy`, `damagePlayer`, `setGameState`, and `playerStamina` are not reached by current production call paths. They are candidates for later cleanup, not deletion in this audit.

## Runtime Architecture

```mermaid
flowchart LR
  App[App] -->|trackingEnabled| Webcam[WebcamFeed]
  App -->|game loop| Enemy[enemyAI]
  Webcam -->|getUserMedia| Video[HTMLVideoElement]
  Video -->|estimatePoses| Pose[BlazePose TFJS]
  Pose -->|Pose[]| Adapter[normalizePoseResult]
  Adapter -->|normalized pose| Motion[motionDetector FSM]
  Motion -->|motion event| Store[Zustand]
  Motion -->|debug| Store
  Webcam -->|pipeline diagnostics| Store
  Store -->|events/debug| Calibration[CalibrationPanel / engine]
  Store -->|state snapshot| Combat[combatEngine]
  Enemy -->|enemy events| Store
  Store --> HUD[App HUD]
```

The same `WebcamFeed -> adapter -> motionDetector` pipeline is intended for gameplay and calibration. `registerPlayerAction()` keeps captured events during calibration but bypasses combat ([gameStore.js](/home/lumi808/Documents/shadowstrike/src/store/gameStore.js:62)).

## Webcam And Pose Pipeline

1. `App` derives `trackingEnabled` from `gameState` and **local** `calibrationOpen`.
2. `WebcamFeed` calls `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' }, audio: false })`.
3. It assigns `video.srcObject`, awaits metadata, calls `play()`, then waits for nonzero dimensions.
4. `initPose()` configures TFJS WebGL and creates a global BlazePose TFJS Lite detector.
5. The rAF `render()` awaits `detectPose(video)`, normalizes its result, draws it, updates motion, and throttles debug/diagnostics to 125 ms.
6. Cleanup stops stream tracks, clears `srcObject`, resets motion state, and cancels only the latest scheduled rAF.

Runtime output is `Pose[]`, not MediaPipe callback objects. TFJS package types define `Pose = { keypoints, keypoints3D?, score? }`; package code maps all 33 BlazePose indexes to names. Adapter support for both named TFJS and indexed MediaPipe-compatible data is therefore defensive compatibility, not duplicate active detectors.

| Semantic landmark | TFJS runtime name | MediaPipe fallback index | Adapter lookup | Visibility source |
| --- | --- | --- | --- | --- |
| nose | `nose` | 0 | named or indexed | `score ?? visibility ?? presence` |
| shoulders | `left_shoulder`, `right_shoulder` | 11, 12 | named or indexed | same |
| elbows | `left_elbow`, `right_elbow` | 13, 14 | named or indexed | same |
| wrists | `left_wrist`, `right_wrist` | 15, 16 | named or indexed | same |
| hips | `left_hip`, `right_hip` | 23, 24 | named or indexed | same |

Coordinates in TFJS output are pixel coordinates for the input video; `keypoints3D` is exposed as `worldLandmarks` but is not used by the motion detector. The video and canvas are CSS-mirrored; inference is not configured with `flipHorizontal`. Thus screen display is mirrored while semantic landmark names remain model-native. Physical left/right UX needs manual validation.

## Motion Detector

`createMotionDetector()` owns local state: previous smoothed frame, timestamps, per-hand states, slip cooldown, and latest debug. Required landmarks are nose, shoulders, elbows, wrists; hips are optional and fall back to synthetic positions. Each hand progresses `guard -> extending -> impact -> retracting -> cooldown -> guard`.

- Guard requires extension/face distance, elbow angle, and stability.
- A punch requires stable guard, extension, elbow gain, speed, direction, offhand guard, and for cross a torso/shoulder-width rotation signal.
- Event emission occurs only after retraction and stable return to guard; this deliberately reduces false positives but creates gameplay latency equal to the return phase.
- Slips derive from nose lateral offset relative to shoulder center.
- Frame gaps reset partial sequences; invalid landmarks set `tracking_invalid` debug.

Strength: explicit FSM and rejection reasons make unit testing strong. Risks: physical thresholds, z values, mirrored UX, state-dependent retraction latency, and calibration conditions have not been validated with real camera output.

## State Ownership

| State | Owner / writer | Main readers | Reset |
| --- | --- | --- | --- |
| Game/HP/score/combo/accuracy fields | Zustand actions | App HUD, combat, enemy loop | `startRound`, `resetGame` |
| `timeLeft`, `playerStamina` | initial Zustand state only | none in App for stamina; no timer writer | reset only |
| `enemyState`, `activeEnemyAttack` | enemy event reducer | App, combat | start/reset |
| `motionDebug`, `pipelineDiagnostics` | WebcamFeed | App, CalibrationPanel | motion reset / feed cleanup |
| `motionEvents` | `registerPlayerAction` | CalibrationPanel | bounded to 120; reset |
| `motionResetToken` | store reset actions | WebcamFeed | monotonic per action |
| `calibrationModeActive` | App and CalibrationPanel | store, WebcamFeed | App close and panel cleanup |
| `calibrationOpen` | App local state | App tracking mount | App close |

Two calibration flags are a real ownership split: App uses `calibrationOpen`, while combat and diagnostics use `calibrationModeActive`. The current effects make them usually agree but do not make disagreement impossible during lifecycle transitions.

## Calibration, Combat, And Enemy

Calibration provides 20 declared scenarios, timer-driven countdown/capture, debug/event collection, statistics, localStorage persistence and JSON download. `warmupMs` and scenario `cooldownMs` are data only: the panel timer currently uses countdown and capture durations. Export contains thresholds, metrics, viewport, user agent, and scenario results, not video/image/raw frames. It is local-only in application code, though model weights are downloaded from TFHub.

Combat accepts jab/cross only against enemy `open`, `recover`, or `stunned`; guard blocks and other states miss. A matching slip marks the active enemy attack dodged. Enemy AI cycles `idle -> open -> guard -> windup -> attack -> recover`, with one `hookLeft` requiring `slipRight`. No timer, win/loss state, visual enemy, or audio system is connected.

## Reset Lifecycle

```mermaid
sequenceDiagram
  participant UI as App/Panel
  participant Store as Zustand
  participant Feed as WebcamFeed
  participant Detector as motionDetector
  UI->>Store: resetGame or resetMotionDetector
  Store->>Store: increment motionResetToken, clear selected buffers
  Store-->>Feed: token subscription rerenders/effect
  Feed->>Detector: reset()
  UI->>Store: setCalibrationModeActive(true/false)
  Note over UI,Store: Panel mount/cleanup and each repetition also reset
```

`resetToken=4` can be normal in development: the Calibration button calls `resetGame`, Panel mount calls `resetMotionDetector`, and React StrictMode can run effect setup/cleanup/setup once extra. This is a strong inference, not a measured browser timeline. A reset does not intentionally restart the webcam effect because the token is held in a ref; unmounting `WebcamFeed` does stop tracks.

## Constraints And Known Architectural Limits

- Client side only; no app backend, upload, database, or recording.
- Model assets are fetched from TFHub by package defaults, so offline operation is not currently supported.
- There is one active pose detector implementation, but it is global module state and has no disposal API in application code.
- `WebcamFeed` is a 442-line component owning stream, inference, canvas, store updates, and diagnostics; it is the most coupled module.
- Debug and runtime state share Zustand; throttling helps but all `useGameStore()` consumers use broad subscriptions.

