# ShadowStrike Project Audit

Tanggal audit: 12 Juli 2026  
Scope: source repository aktif, konfigurasi, dependensi lokal, test, build, HTTP local check, dan laporan observasi browser yang diberikan. Audit ini tidak mengubah perilaku runtime, threshold motion, dependensi, atau gameplay.

## Executive Summary

Status keseluruhan: **READY FOR TARGETED PIPELINE FIX**.

Arsitektur dasar dapat dipertahankan: satu webcam component mengalirkan pose ke adapter, motion detector, Zustand, lalu calibration atau combat. Unit dan synthetic-motion coverage cukup baik untuk logika murni, tetapi tidak ada test yang memasang React, memanggil `getUserMedia`, memakai `HTMLVideoElement`, atau menjalankan `estimatePoses`. Karena itu 68 test yang lulus tidak membuktikan webcam fisik.

Blocker saat ini adalah pipeline pose fisik: Calibration Mode melaporkan `requiredValid=false`, `missing_shoulders`, dan semua visibility `N/A`. Kode dan artefak library menunjukkan adapter cocok dengan output TFJS BlazePose yang dipakai. Bukti paling kuat mengarah pada hasil inference kosong atau keypoint tanpa score, bukan mismatch array/object. Konfirmasi final membutuhkan satu trace runtime per stage (model, result count, keypoint count) pada browser dengan kamera.

## Current Status

| Area | Status | Evidence |
| --- | --- | --- |
| App, lint, build | PASS | `npm run lint`, `npm run build` pada audit ini |
| Unit/synthetic tests | PASS, 68 tests | `npm test`; 32 test motion pada `src/pose/__tests__/motionDetector.test.js` |
| Browser loading | PASS for HTTP only | `curl` ke dev server menghasilkan HTTP 200; bukan bukti UI/browser |
| Physical camera pipeline | BLOCKED / not verified | observasi browser: visibility `N/A`, `missing_shoulders` |
| Jab/cross/slip algorithm | Implemented, synthetic only | [motionDetector.js](/home/lumi808/Documents/shadowstrike/src/pose/motionDetector.js:1010) dan 32 test fixture |
| Combat/enemy loop | Implemented, not end-to-end verified | [App.jsx](/home/lumi808/Documents/shadowstrike/src/App.jsx:54), [enemyAI.js](/home/lumi808/Documents/shadowstrike/src/game/enemyAI.js:17) |
| Round timer/result screen/enemy rendering | Incomplete | `timeLeft` tidak memiliki writer selain reset; tidak ada renderer enemy atau result state |

## Current Webcam Bug RCA

### Symptom

Di Calibration Mode: `requiredValid=false`, `invalidReason=missing_shoulders`, dan semua landmark diagnostics bernilai `N/A`.

### First observable failing stage

Stage M, landmark yang dapat dipakai diagnostics, adalah kegagalan pertama yang teramati. `getLandmarkStatus()` menghasilkan `missing_shoulders` ketika required keypoint tidak ada, score tidak finite, atau score di bawah 0.35 ([calibrationDiagnostics.js](/home/lumi808/Documents/shadowstrike/src/calibration/calibrationDiagnostics.js:122)). `N/A` adalah representasi eksplisit untuk `null`/non-finite, bukan nilai landmark ([calibrationDiagnostics.js](/home/lumi808/Documents/shadowstrike/src/calibration/calibrationDiagnostics.js:22)).

### Fault Tree

```mermaid
flowchart TD
  A[requiredValid false + all N/A] --> B{Diagnostics menerima pose?}
  B -->|empty normalized pose| C[Inference returns [] / no person detected]
  B -->|named points but null/low score| D[Pose confidence unavailable or below threshold]
  B -->|unexpected output| E[Adapter shape mismatch]
  C --> F[Framing, lighting, model input, inference state]
  D --> F
  E --> G[Less likely: TFJS runtime output is named keypoints]
  A --> H[Stale/reset state]
  H --> I[Possible but insufficient evidence]
```

Most likely root cause: `estimatePoses(video)` resolves but yields no usable person/keypoints on the physical input. The library's TFJS BlazePose implementation explicitly returns `[]` when landmarks cannot be produced; its documented output is `Pose[]` with named `keypoints`.

Secondary hypotheses:

- Keypoints arrive but scores are absent, null, or below `POSE_MIN_SCORE` (0.35).
- A browser/device/model-loading condition prevents meaningful inference while still allowing the loop to run.
- A stale diagnostic after a reset is possible, but less likely because the reported `missing_shoulders` is produced by the active diagnostics path.

Evidence against the original shape-mismatch hypothesis: runtime config is `BlazePose`, `runtime: 'tfjs'` ([poseDetector.js](/home/lumi808/Documents/shadowstrike/src/pose/poseDetector.js:21)); package types declare `estimatePoses(...): Promise<Pose[]>`, and `Pose` has `keypoints`/`keypoints3D`. The packaged implementation adds names including `left_shoulder` and `right_shoulder`. The adapter handles the array wrapper and named keypoints ([poseAdapter.js](/home/lumi808/Documents/shadowstrike/src/pose/poseAdapter.js:61)).

Unknowns blocking certainty: actual values for `cameraReady`, `videoSize`, `poseModelReady`, `poseLoopRunning`, `poseFrames`, `landmarkCount`, and browser console/network model requests. The audit agent had no browser automation or physical camera access.

Minimal next diagnostic action: capture one Calibration Diagnostics panel screenshot/value set plus browser console/network entries after 5 seconds of a clearly framed upper body. The next patch should emit a bounded `rawPoseCount`, normalized keypoint count, and first keypoint name/score only in diagnostics, then add a mocked component lifecycle test before changing detection behavior.

## Webcam Pipeline Status

Statuses distinguish static call-path evidence from physical proof.

| Stage | Status | Evidence / limitation |
| --- | --- | --- |
| A. tracking mode active | PASS | Calibration panel opens only with local `calibrationOpen`; `getTrackingEnabled()` returns true ([App.jsx](/home/lumi808/Documents/shadowstrike/src/App.jsx:48)). |
| B. WebcamFeed mounted | PASS (code path) | Rendered when `trackingEnabled` ([App.jsx](/home/lumi808/Documents/shadowstrike/src/App.jsx:111)). |
| C. `mediaDevices` available | NOT PROVEN physically | Checked in diagnostics, but no captured value. |
| D. `getUserMedia` called | NOT PROVEN physically | Awaited in [WebcamFeed.jsx](/home/lumi808/Documents/shadowstrike/src/components/WebcamFeed.jsx:249); no runtime spy. |
| E. live stream | NOT PROVEN physically | Derived from track state in diagnostics. |
| F. video element | PASS (code path) | Ref is rendered and receives `srcObject`. |
| G. metadata loaded | NOT PROVEN physically | Code waits for `loadedmetadata`; no timeout. |
| H. video dimensions valid | NOT PROVEN physically | Code waits for nonzero dimensions; no timeout/cancellation. |
| I. pose model ready | NOT PROVEN physically | `initPose()` is awaited before render. |
| J. inference loop | NOT PROVEN physically | `render()` schedules itself after inference; no direct observation. |
| K. pose result received | NOT PROVEN | A resolved empty result is indistinguishable from a missing person in current diagnostics. |
| L. normalized | PASS (code path), content unproven | `normalizePoseResult()` is called on every completed inference. |
| M. usable landmark count | FAIL in reported session | `N/A`/`missing_shoulders` proves no required usable values reached diagnostics. |
| N. required landmarks | FAIL in reported session | Browser observation says `requiredValid=false`. |
| O. motion detector frame | NOT PROVEN / likely not reached | Called only when normalized keypoints have nonzero length. |
| P. motionDebug store update | NOT PROVEN | Same nonempty-keypoint guard; no component test. |
| Q. calibration collector | NOT PROVEN | Depends on recording phase and `motionDebug`/events. |
| R. calibration UI current state | PASS for displayed symptom | Panel reads Zustand directly; stale-state behavior remains untested. |

## Critical Findings

| ID | Area | Severity | Finding | Evidence | Impact | Recommended action | Sprint | Status |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| AUD-01 | Physical pipeline | P1 | No usable pose landmarks reach calibration diagnostics in the reported browser run. | Reported `missing_shoulders`/all `N/A`; status logic in `calibrationDiagnostics.js:122`. | Core input and gameplay unavailable. | Add bounded per-stage runtime evidence; reproduce with a real camera; patch only the first failing stage. | Pipeline fix | Open |
| AUD-02 | Test infrastructure | P2 | No React/component/browser/camera lifecycle tests exist. | 7 test files all import pure modules; no `WebcamFeed` test. | 68 PASS can coexist with broken physical pipeline. | Add jsdom component tests with mocked stream/video/pose, then browser smoke test. | Test infrastructure | Open |
| AUD-03 | Lifecycle | P2 | `waitForVideoDimensions()` loops via rAF with no timeout or cleanup cancellation. | [WebcamFeed.jsx](/home/lumi808/Documents/shadowstrike/src/components/WebcamFeed.jsx:55). | A zero-dimension video can leave initialization pending and diagnostics incomplete. | Add cancellation/timeout and a ready-state diagnostic in a targeted patch. | Pipeline fix | Open |
| AUD-04 | Lifecycle/memory | P2 | Global pose detector is recreated each feed mount and never disposed. | `initPose()` creates detector; no `dispose()` call. | Repeated calibration/mounts can retain model resources. | Own detector lifecycle explicitly; dispose on final app teardown or reuse safely. | Pipeline hardening | Open |
| AUD-05 | State ownership | P2 | Calibration has two state sources: local `calibrationOpen` controls tracking; store `calibrationModeActive` controls combat/diagnostics. | [App.jsx](/home/lumi808/Documents/shadowstrike/src/App.jsx:41), [gameStore.js](/home/lumi808/Documents/shadowstrike/src/store/gameStore.js:41). | Transitional disagreement is possible. | Consolidate ownership only after pipeline diagnosis; add transition tests first. | Lifecycle hardening | Open |
| AUD-06 | Reset | P2 | Reset is distributed across button entry, panel mount/unmount, repetition actions, and store actions. | `CalibrationPanel.jsx:106`, `:168`, `:181`, `:251`, `:289`; `App.jsx:185`. | StrictMode and repeated entry can increment token several times. | Document a single reset intent/action and test full timeline. | Lifecycle hardening | Open |
| AUD-07 | Gameplay | P2 | Round timer and result flow are absent; player stamina is unused. | `timeLeft` initialized only; no timer writer found. | MVP cannot complete a round. | Implement after physical input is proven. | Gameplay completion | Open |
| AUD-08 | UX | P2 | No enemy canvas/visual renderer, audio, or physical hit feedback beyond text HUD. | Only pose canvas in `WebcamFeed`; App text HUD. | Sparring loop is not yet playable as an experience. | Add renderer/feedback after core input. | Gameplay completion | Open |
| AUD-09 | Performance | P2 | Production JS is a single 2.03 MB chunk (375 KB gzip). | `npm run build` warning. | Startup/model readiness may suffer on lower-end devices. | Profile first; consider lazy loading tracking path. | Performance | Open |
| AUD-10 | Privacy/dependency | P2 | TFJS model weights load from `https://tfhub.dev` by default. | Installed package defaults at `pose-detection.js:2704`; no local model files. | Webcam frames remain local, but gameplay requires third-party model downloads/network. | Disclose this; choose hosted/local model policy later. | Release readiness | Open |
| AUD-11 | Dependency | P3 | `npm audit` reports 2 vulnerabilities through Vite/esbuild; available remediation is breaking. | `npm audit`, `npm audit --omit=dev`. | Development-server exposure needs triage. | Upgrade in an isolated dependency sprint; do not force-fix blindly. | Maintenance | Open |
| AUD-12 | Documentation | P3 | README is still the Vite template. | [README.md](/home/lumi808/Documents/shadowstrike/README.md:1). | Misstates project and status. | Updated in this audit. | Complete |

## Product Readiness

| Feature | Actual status |
| --- | --- |
| App startup | IMPLEMENTED BUT NOT VERIFIED in browser by audit agent |
| Webcam permission / preview | IMPLEMENTED BUT NOT VERIFIED physically |
| Pose model | IMPLEMENTED BUT NOT VERIFIED physically |
| Pose landmarks | BROKEN in reported session |
| Guard, jab, cross, slip | WORKING IN SYNTHETIC TESTS |
| Combat validation / HP / score / combo / accuracy | IMPLEMENTED BUT NOT VERIFIED end-to-end |
| Enemy AI / dodge | IMPLEMENTED BUT NOT VERIFIED end-to-end |
| Round timer / results | NOT IMPLEMENTED |
| Enemy rendering / audio feedback | PLACEHOLDER / NOT IMPLEMENTED |
| Calibration scenarios / export | IMPLEMENTED BUT NOT VERIFIED physically |
| Reset | PARTIALLY IMPLEMENTED; lifecycle needs integration coverage |
| Mobile / browser compatibility | NOT VERIFIED |

## Risks And Priorities

1. Prove stages C through M with a physical browser run before tuning any threshold.
2. Add lifecycle/component tests for stream, metadata, dimensions, empty pose, and cleanup.
3. Resolve detector ownership, timeout/cancellation, and calibration-state ownership incrementally.
4. Complete round timer, win/loss result, enemy visual, and feedback only after motion input is reliable.
5. Profile bundle/inference and make a model hosting policy before release.

## Audit Limitations

- No browser automation, DevTools, real webcam, lighting, or device-performance access was available.
- HTTP 200 from local Vite proves only that HTML is served.
- No coverage command exists; no percentage is claimed.
- Physical detection behavior, camera permissions, StrictMode browser timing, model download success, and UI responsiveness remain unverified.

