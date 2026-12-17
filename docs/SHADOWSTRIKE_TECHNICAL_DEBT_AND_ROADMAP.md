# ShadowStrike Technical Debt And Roadmap

Tanggal audit: 12 Juli 2026. Roadmap ini memprioritaskan stability dan responsiveness; tidak merekomendasikan rewrite atau threshold tuning pada tahap pertama.

## Debt Register

| Priority | Debt | Evidence | Proposed resolution |
| --- | --- | --- |
| P1 | Physical pose diagnostics have no usable required landmarks | reported calibration symptom | targeted per-stage trace and real-camera reproduction |
| P2 | No webcam/component/E2E test infrastructure | no test imports `WebcamFeed` | add mocked lifecycle/component and fake-media browser smoke tests |
| P2 | Video-dimension wait has no timeout/cancellation | `WebcamFeed.jsx:55` | bounded, cancellable readiness wait with clear reason |
| P2 | Detector is global and never disposed | `poseDetector.js` | define reuse/dispose ownership and unmount policy |
| P2 | Calibration state and reset ownership split | `App.jsx`, `CalibrationPanel.jsx`, store | test state transitions, then consolidate incrementally |
| P2 | Core gameplay lacks timer/result/enemy visual | store/App code trace | complete only after physical input works |
| P2 | Large single JS bundle | build warning: 2.03 MB | profile and lazily load tracking stack if confirmed beneficial |
| P3 | Template README and missing docs | audit baseline | resolved by audit docs/README update |
| P3 | Unused/dead candidates | static import/use search | remove only with dedicated tests/change review |
| P3 | Vite/esbuild audit findings | `npm audit` | isolated compatibility/security upgrade |

## Immediate Bug-Fix Sprint: Pipeline Evidence

Goal: identify the first failed physical stage, with no threshold changes.

1. Add bounded diagnostics that distinguish camera, model init, inference exception, raw pose count, normalized keypoint count, and low/missing score.
2. Ensure pending metadata/dimension waits observe cleanup and surface a timeout reason.
3. Preserve privacy: aggregate counts/reasons only, no raw video, image, or full pose telemetry upload.
4. Reproduce CAL-01 on one browser/device and attach values/console errors to the next issue.

Exit criteria: one first failure stage is confirmed by runtime evidence; error state is not mislabeled as a camera error.

## Pipeline Integration Sprint

1. Add component tests for stream setup, success, empty pose, inference error, unmount, and StrictMode.
2. Add a fake-media browser smoke path and assert diagnostics reach expected state transitions.
3. Resolve global detector lifecycle: reuse safely or dispose deterministically; avoid overlapping initialization.
4. Add an in-flight policy for inference and test it. Current sequential `await` prevents normal overlap but leaves error/cleanup races untested.

Exit criteria: tests exercise the `WebcamFeed` runtime entry point and a mocked nonempty pose updates `motionDebug` and Zustand.

## Physical Calibration Sprint

1. Run the selected manual matrix, beginning CAL-01, CAL-07, CAL-13/14, and CAL-19.
2. Verify semantic left/right behavior because UI is mirrored but inference is not explicitly flipped.
3. Review aggregate results before any threshold proposal; maintain current thresholds during collection.
4. Validate exported JSON does not include raw frames; explain that user agent, viewport, and aggregate metrics are stored locally.

Exit criteria: sufficient clean tracking data to judge false positives/negatives for one supported configuration.

## Gameplay Completion Sprint

1. Implement an authoritative round clock and terminal win/loss/draw state.
2. Bind stamina or remove it from MVP state in a focused change.
3. Add visible enemy state/attack telegraph rendering and concise hit/block/dodge feedback.
4. Add component/store tests for round completion/restart and enemy lifecycle.

## Performance And UX Sprint

1. Profile cold model load, pose FPS, main-thread time, memory across repeated calibration entries, and render throughput.
2. Evaluate dynamic import or chunking only after measurements; TFJS is the obvious bundle contributor.
3. Resize canvas from video/display dimensions and verify overlay alignment on common aspect ratios.
4. Add responsive/mobile manual checks after desktop physical pipeline is stable.

## Release Readiness Criteria

- Physical pose pipeline verified on declared supported browser/device matrix.
- Empty pose, permission failure, model failure, and cleanup have explicit user-visible safe states.
- Browser/component tests exist for the core lifecycle; no duplicate stream/loop on repeated calibration actions.
- Round completion and reset work from actual detected motions.
- Bundle/performance budget and external model-hosting policy are documented.
- Dependency audit is triaged; no forced breaking upgrade without compatibility validation.

## Deferred Features

Do not add hooks, uppercuts, multiplayer, backend, recording, analytics, ML classifier, new pose library, database, audio system expansion, or broad UI refactor until physical pose input and its lifecycle tests are stable.

