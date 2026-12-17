# ShadowStrike Autonomous Execution Plan

Status: active  
Updated: 2026-07-12

## Goal

Reach the Definition of Done in `AGENTS.md`: a complete single-player round that is testable locally and ready for one consolidated physical webcam validation session. Physical movement recognition and subjective feel remain human-validation gates; no synthetic or mocked result will be recorded as physical proof.

## Baseline

- Branch: `master`; worktree was already dirty before autonomous execution.
- Existing pipeline: `WebcamFeed -> BlazePose TFJS -> poseAdapter -> motionDetector -> Zustand -> calibration/combat`.
- Current tests: 74 pure/unit/synthetic tests. No React component, browser, fake-media, or physical-camera evidence.
- Existing Sprint 1 instrumentation: bounded stage diagnostics, readiness timeouts/cancellation, raw/normalized pose counters, and separated camera/model/inference reasons.
- Constraints: no threshold changes without physical calibration data and user approval; no new movements, backend, recording, analytics, or destructive Git operations.

## Milestones

### M0 — Baseline and Living Plan

Dependencies: none.  
Acceptance: source/test/docs inventory completed; plan and progress log describe actual state.  
Status: complete. Evidence: current inventory, audit, and execution plan recorded.

### M1 — Runtime Entry-Point Test Infrastructure

Dependencies: M0.  
Scope: add browser-like test environment and component tests for `WebcamFeed` with mocked media stream, video readiness, pose model, rAF, and canvas. Cover success, empty pose, inference error, cleanup, StrictMode, no duplicate stream/loop, and no overlapping inference.  
Acceptance: tests mount the actual component; mocked nonempty pose updates store diagnostics/debug; cleanup and errors are asserted.  
Status: complete. Evidence: `WebcamFeed` jsdom tests cover successful pose, empty pose, inference failure, unmount/late inference, and StrictMode stream cleanup; full suite 79 tests passes.

### M2 — Pipeline Lifecycle Ownership

Dependencies: M1.  
Scope: make detector init/reuse/disposal explicit, protect asynchronous results after cleanup, define inference in-flight policy, and verify timeout/error diagnostics through runtime entry point.  
Acceptance: deterministic detector lifecycle; no duplicate loop/stream in tests; late inference cannot mutate state.  
Status: complete. Evidence: shared initialization, lease-counted release, and disposal tests pass; full suite 82 tests passes.

### M3 — Calibration and Reset State Consolidation

Dependencies: M1, M2.  
Scope: one calibration tracking source of truth, one reset API with reason/timestamp/count, and transition tests for gameplay/calibration/StrictMode.  
Acceptance: no divergent calibration flags; reset behavior tested through component and store paths.  
Status: complete. Evidence: Zustand now owns calibration visibility and reset metadata; store/component regression tests pass; full suite 83 tests passes.

### M4 — Complete Round Domain

Dependencies: M3.  
Scope: authoritative timer, terminal win/lose/draw state, clean restart, and explicit stamina decision. Add game-domain tests.  
Acceptance: HP or timer can finish a round; restart clears terminal state and loop state.  
Status: complete. Evidence: authoritative timer and terminal-state store tests pass; full suite 87 tests passes.

### M5 — Playable Presentation and Fake-Media Smoke

Dependencies: M4.  
Scope: basic canvas enemy/attack telegraph, compact feedback, result screen, responsive layout checks, and fake-media browser smoke where local browser tooling is available.  
Acceptance: visual state is driven by store; smoke test is documented or its environment blocker is documented.  
Status: complete with documented browser-smoke environment limitation. Evidence: state-driven canvas renderer tests and full suite 89 tests pass; no local Chromium executable exists.

### M6 — Validation Bundle and Human Gate

Dependencies: M1-M5.  
Scope: consolidate diagnostics, export aggregate validation results, documentation, and one manual validation protocol covering camera, landmarks, left/right, guard, punch/slip, false positives, latency, reset, and console/network evidence.  
Acceptance: `USER_VALIDATION_REQUIRED.md` exists; all independent code/tests are complete; no physical claims are made.  
Status: superseded by M7 targeted pipeline recovery. The first human report proved camera/video loop but showed missing landmark diagnostics; its original broad scenario protocol is no longer the next action.

### M7 — Pose Result Normalization and Diagnostic Recovery

Dependencies: M1-M6 and the user runtime report.  
Scope: inspect installed BlazePose TFJS output contract; normalize `Pose[]` first pose and semantic keypoint aliases; preserve finite `score` when `visibility` is absent; export a bounded pre-scenario snapshot from raw result through normalized landmarks and detector counters.  
Acceptance: one export contains stage/failure, inference, raw/normalized keypoint metadata, bounded available names, required landmark presence/scores, counters, video/model/loop state, and no raw frames. Tests cover empty/no-keypoint/unmapped/no-score/low-score/valid paths and Zustand delivery.  
Status: code complete; physical validation pending. Evidence: installed package declares `Promise<Pose[]>` and BlazePose assigns snake_case `keypoint.name` and `score`; targeted tests pass locally.

### M8 — Canonical Keypoint Schema Alignment

Dependencies: M7 and the second user runtime export.  
Scope: remove ambiguous zero coercion, adopt one canonical keypoint contract, support legacy nested position only at the adapter boundary, gate calibration by finite coordinates plus confidence, and export bounded raw/canonical schema metadata.  
Acceptance: every runtime consumer reads only canonical direct fields; direct BlazePose and nested-position compatibility fixtures retain coordinates/confidence; diagnostics distinguish missing coordinates from missing confidence; no raw pose/frame is exported.  
Status: code complete; physical validation pending.

#### Schema Inventory

| Module | Raw schema fields read | Canonical schema fields read | Decision |
| --- | --- | --- | --- |
| `poseDetector.js` | none; returns `estimatePoses()` unchanged | none | Boundary remains adapter only. Installed TFJS declarations define `Pose[]`, `keypoints[]`, direct `x/y/z?/score?/name?`. |
| `poseAdapter.js` | direct `x/y/z`, `score`, `visibility`, `confidence`, `presence`; compatibility `position.x/y/z` | emits `name`, `x`, `y`, `z`, `score`, `visibility` | Sole fallback/normalization owner. Coordinates are `video_pixels`; no normalization is required because detector ratios use shoulder width and canvas needs pixels. |
| `WebcamFeed.jsx` | none after adapter | `pose.keypoints`; diagnostics snapshot | Sends canonical pose to motion detector and Zustand. |
| `motionDetector.js` | none | direct `name/x/y/z/score` | Rejects nonfinite x/y/score. It uses ratio geometry, so it must not normalize a second time. |
| `calibrationDiagnostics.js` | bounded raw first-keypoint inspection only | direct canonical `name/x/y/score/visibility` | Requires finite coordinates and confidence separately. |
| `calibrationExport.js` | none | bounded diagnostics fields | Exports schema metadata/counters only; never raw pose/video/frame. |
| `drawPose.js` | none | direct canonical `x/y/score` | Draws only finite pixel coordinates and confidence. |

Canonical keypoint contract: `{ name, x, y, z, score, visibility }`. `x/y` are finite numbers or `null`; `z` is finite or `null`; `score` uses finite raw `score` then confidence fallback; `visibility` uses finite raw `visibility` then score fallback. No field may contain `NaN`.

## Technical Decisions

- Prefer testable local modules and existing React/Zustand patterns over framework replacement.
- Add only development dependencies needed for component/browser-like tests.
- Keep all diagnostic payloads bounded: booleans, counters, timestamps, reason strings, selected landmark scores, and aggregate FPS only.
- Treat model-hosting policy and physical calibration thresholds as later human/product decisions.

## Risks and Human Gates

- Physical pose output, left/right semantics, lighting/framing, browser permissions, and motion quality require user-run validation.
- Latest physical evidence confirms an active 640x480 webcam and an approximately 14.21 FPS pose loop, but not a usable normalized landmark set. The next single export determines whether the break is inference output, names, score confidence, or detector forwarding.
- The latest export strengthens this: 1 pose, 33 named keypoints, and 1,342 detector frames reached the application at 18.18 FPS, but raw direct numeric fields and confidence were absent. The first remaining physical question is the raw keypoint object shape, captured by M8's bounded key list and raw/canonical coordinate fields.
- No Chromium executable is available in the current environment; browser smoke may require an installed browser or will be documented as unavailable.
- TFHub model download remains an external runtime dependency and needs real-browser validation.

## Evidence Ledger

| Milestone | Static/unit evidence | Browser-like evidence | Physical evidence |
| --- | --- | --- | --- |
| M0 | repository inventory recorded | N/A | N/A |
| M1 | 5 component tests; full suite 79 PASS | jsdom fake media/video/rAF | none |
| M2 | 3 detector lifecycle tests; full suite 82 PASS | component cleanup exercised with mocked detector | none |
| M3 | store transition test; full suite 83 PASS | existing fake-media component regression | none |
| M4 | 4 round lifecycle tests; full suite 87 PASS | result overlay compiled | none |
| M5 | 2 renderer tests; full suite 89 PASS | jsdom lifecycle suite; native browser unavailable | none |
| M6 | export regression test; full suite 89 PASS | N/A | pending one bundled user session |
| M7 | adapter, diagnostics, export, and component tests | jsdom fake `Pose[]`/media pipeline | pending one 10-second JSON export |
| M8 | canonical schema, finite-coordinate gate, and export privacy tests | jsdom nested-position path reaches detector | pending one 10-second JSON export |
