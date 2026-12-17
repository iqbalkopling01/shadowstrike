# ShadowStrike Testing Strategy

Tanggal audit: 12 Juli 2026. Semua test saat ini berjalan dalam environment Vitest default (bukan jsdom/browser) dan memakai source production modules secara langsung.

## Existing Inventory

| Test file | Tests | Category | What it proves | Main gap |
| --- | ---: | --- | --- | --- |
| `motionDetector.test.js` | 32 | synthetic motion/unit | FSM positives, negatives, cooldown/reset, slips, noise, 3000 frames | fixtures are authored to detector assumptions; no camera/model |
| `poseAdapter.test.js` | 4 | adapter unit | named TFJS-shaped data, indexed fallback, null/NaN behavior | no actual `estimatePoses` invocation or low-score full frame |
| `gameStoreMotionPipeline.test.js` | 4 | store | calibration suppresses combat; token behavior | no React subscription or concurrent runtime updates |
| `calibrationDiagnostics.test.js` | 14 | diagnostics unit | readiness calculations and error mapping | no physical stream/video lifecycle |
| `calibrationEngine.test.js` | 9 | calibration unit | capture/result classification | no panel timer/events |
| `calibrationStatistics.test.js` | 5 | statistics unit | median, summary, recommendation logic | no physical results |
| `calibrationExport.test.js` | 2 | export unit | schema/privacy and aggregate environment fields | no browser download/localStorage |
| `WebcamFeed.test.jsx` | 5 | component lifecycle | mocked media/pose success, empty result, inference error, unmount, StrictMode cleanup | not a physical camera |
| `poseDetector.test.js` | 3 | module lifecycle | shared init, lease release/disposal, inference forwarding | not real WebGL/model download |
| `roundLifecycle.test.js` | 4 | game domain | draw/win/lose/restart | no physical motion input |
| `enemyRenderer.test.js` | 2 | renderer unit | state-driven canvas drawing and telegraph | no native browser pixel check |

Total: 89 passing tests. `WebcamFeed` is mounted in jsdom with mocked media/video/pose/rAF/canvas. There are still 0 tests that call real `getUserMedia`, real `estimatePoses`, inspect native browser pixels, or run browser E2E.

## What Existing Tests Do And Do Not Prove

The tests provide strong deterministic regression coverage for pure math/FSM/calibration logic. They do not prove that a real webcam is mounted, model weights load, video dimensions become valid, inference returns a person, normalized landmarks reach Zustand, or CalibrationPanel rerenders. Therefore a physical pipeline may fail while all 68 tests pass; every current suite can manufacture its own input without crossing the video-model boundary.

The adapter fixture for named keypoints resembles the actual TFJS API, and the adapter called by runtime is the same exported function. This reduces format-mismatch risk but does not prove the physical result is nonempty or scored.

## Required Test Layers

1. Pure unit tests: retain current motion/adapter/calibration suites. Add adapter cases for `[]`, full 33 named TFJS keypoints, missing name, low score, and `keypoints3D` preservation.
2. Module integration tests: mock `initPose`/`detectPose`, feed a nonempty normalized pose through the same `WebcamFeed` path, assert detector/debug/store writes.
3. Component lifecycle tests: use jsdom and React Testing Library (or equivalent existing-compatible tooling) to mount `WebcamFeed`; mock `mediaDevices.getUserMedia`, `play`, `loadedmetadata`, dimensions, rAF, canvas, success/failure cleanup, StrictMode.
4. Browser smoke tests: run a real browser with fake media stream and deterministic pose stub. Assert diagnostics advance from camera-ready to landmark-valid and no duplicate loops occur.
5. Manual physical matrix: run real devices/browsers, record only aggregate diagnostics and calibration report, never camera frames.

## Browser And Webcam Test Matrix

| Case | Expected assertion |
| --- | --- |
| Permission denied | safe reason `camera_permission_denied`; no loop/stream leak |
| No camera / in use | mapped error; no unhandled rejection |
| Metadata delayed | no premature inference; diagnostic updates |
| Dimensions stay zero | bounded timeout/cancel behavior; no infinite rAF wait |
| Model init fails | distinguish model failure from camera failure |
| `estimatePoses` returns `[]` | landmark count 0, explicit `no_person_detected`/equivalent diagnostic |
| Named full pose | required landmarks valid; detector debug appears |
| Low score keypoint | exact missing-landmark reason |
| Inference rejects | loop continues or stops with explicit model/inference error, by policy |
| Unmount during init/inference | tracks stop, rAF cancel, late result cannot write state |
| StrictMode | no persistent duplicate stream/loop; token count is intentional |
| Calibration open/close | tracking and combat flags agree; combat remains suppressed |
| Reset during recording | event buffer and capture boundary stay isolated |

## Manual Physical Test Matrix

| Dimension | Variants |
| --- | --- |
| Browser | current Chromium, Firefox, Safari where available |
| Device | desktop integrated webcam, external webcam, mobile if targeted |
| Framing | shoulders-to-hips, near/far, left/right handed visual check |
| Lighting | bright, normal indoor, low light |
| Network/model | first load online, cached reload, offline expected limitation |
| Motions | CAL-01, CAL-02/03, CAL-07, CAL-10, CAL-13/14, CAL-19 |

## Motion Detection Definition Of Done

- Camera, model, result count, keypoint count, and required-landmark readiness are independently observable.
- One supported browser/device passes CAL-01, CAL-07, CAL-14, and CAL-19 physically with retained aggregate report.
- Negative motions CAL-02/03/04/05/10/13 do not generate prohibited hits in the tested sample.
- No duplicate rAF/stream survives calibration open-close-reset under StrictMode.
- Component/browser tests cover empty results, error paths, and cleanup.
- Threshold changes, if any, are driven by calibration evidence and reviewed separately.
