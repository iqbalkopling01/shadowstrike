# ShadowStrike Human Validation Required

Status: READY FOR USER VALIDATION. Webcam, BlazePose, pose count, 33 semantic names, dan detector loop telah terbukti aktif pada perangkat user. Yang belum terbukti adalah bentuk payload numerik raw dan canonical keypoint.

## Privacy

Jangan rekam atau kirim video, screenshot tubuh, raw pose array, atau frame kamera. Export berisi counters, nama keypoint maksimal 40, score landmark wajib, dan status pipeline saja.

## Satu Langkah Validasi

1. Jalankan `npm run dev`, buka URL lokal di browser Chromium-based terbaru bila tersedia.
2. Izinkan kamera, masuk ke `Calibration Mode`, dan biarkan terbuka selama 10 detik. Tidak perlu menjalankan scenario apa pun.
3. Klik `Export Pipeline Diagnostic` dan kirim satu file JSON yang terunduh.

File harus memuat `pipelineDiagnosticSnapshot` berikut: `pipelineStage`, `failureStage`, `inferenceCalls`, `inferenceErrors`, `lastInferenceError`, `rawPoseCount`, `rawKeypointCount`, `normalizedKeypointCount`, `rawFirstKeypointKeys`, `rawFirstKeypointName`, `rawFirstKeypointXFinite`, `rawFirstKeypointYFinite`, `rawFirstKeypointZFinite`, `rawFirstKeypointScore`, `rawFirstKeypointVisibility`, `normalizedFirstKeypointKeys`, `normalizedFirstKeypointX`, `normalizedFirstKeypointY`, `normalizedFirstKeypointZ`, `normalizedFirstKeypointScore`, `normalizedFirstKeypointVisibility`, `coordinateUnits`, `requiredLandmarkPresence`, `requiredLandmarkCoordinatesFinite`, `requiredLandmarkConfidenceFinite`, `requiredLandmarkScore`, `poseFrames`, `detectorFrames`, `videoSize`, `poseModelReady`, `poseLoopRunning`, dan `pipelineStatus`.

Jangan mengubah threshold sampai snapshot fisik tersebut tersedia dan disetujui user.
