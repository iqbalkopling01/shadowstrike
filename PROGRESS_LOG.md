# ShadowStrike Progress Log

## 2026-07-12 — Sprint 1: Pembuktian Pipeline Fisik

**Status awal:**
- Branch aktif `master` dengan dirty worktree yang sudah berisi perubahan tracked dan untracked dari sprint sebelumnya.
- `PROGRESS_LOG.md` belum ada; Sprint 1 dipilih sebagai sprint paling awal sesuai `docs/AGENTS.md`.
- Bukti runtime user sebelumnya hanya menunjukkan `requiredValid=false`, `missing_shoulders`, dan landmark `N/A`; belum ada counter per tahap pipeline.

**Dikerjakan:**
- Menambahkan diagnostics runtime bounded untuk stage inisialisasi, panggilan `getUserMedia`, inference call/error count, raw pose count, normalized keypoint count, timestamp inference, serta first normalized keypoint name/score.
- Memisahkan reason kamera, video, model, dan inference agar kegagalan tidak seluruhnya dilabeli sebagai camera error.
- Menambahkan timeout 8 detik dan cancellation berbasis `AbortSignal` untuk metadata dan video dimensions.
- Menangani rejection `detectPose()` di render loop dan menerbitkan `pose_inference_failed` tanpa unhandled rejection.
- Menampilkan diagnostics baru di Calibration Mode.

**File dibuat:**
- `src/utils/videoReadiness.js`
- `src/utils/__tests__/videoReadiness.test.js`
- `PROGRESS_LOG.md`

**File diubah:**
- `src/components/WebcamFeed.jsx`
- `src/components/CalibrationPanel.jsx`
- `src/calibration/calibrationDiagnostics.js`
- `src/calibration/__tests__/calibrationDiagnostics.test.js`

**Terbukti lewat test:**
- Metadata readiness resolve/timeout dan dimensions readiness resolve/cancellation diuji secara unit.
- Model/inference error reason dipisahkan dari permission camera error.
- Preflight meneruskan `no_pose_detected` sebelum detector readiness.
- `npm test`: PASS, 74 tests.
- `npm run lint`: PASS.
- `npm run build`: PASS, dengan warning bundle size yang sudah diketahui.

**Terbukti lewat runtime user:**
- Belum ada runtime user baru pada sesi ini.
- Tidak ada klaim bahwa webcam, model, atau pose fisik sudah bekerja.

**Masih asumsi atau belum terverifikasi:**
- Tahap fisik pertama yang gagal pada perangkat user belum terkonfirmasi.
- Nilai aktual camera readiness, video dimensions, model readiness, raw pose count, normalized keypoint count, dan inference errors belum diterima.
- Framing, pencahayaan, permission browser, dan model download belum dapat diuji oleh agent.

**Exit criteria:**
- BELUM TERPENUHI

**Alasan:**
- Sprint 1 mensyaratkan tahap pertama yang gagal dan alasan spesifik berdasarkan diagnostics runtime nyata. Kode sekarang menyediakan bukti tersebut, tetapi observasi webcam user belum tersedia.

**Known issues:**
- Tidak ada component/browser lifecycle test; itu scope Sprint 2.
- Pose detector global belum memiliki lifecycle disposal; tidak diubah karena bukan scope Sprint 1.

**Rekomendasi satu langkah berikutnya:**
- User menjalankan Calibration Mode dan mengirim diagnostics Sprint 1 serta console/browser error bila ada.

## 2026-07-12 — Sprint 1: Re-audit dan Validasi Menunggu Runtime User

**Status awal:**
- Branch aktif `master` tetap memiliki dirty worktree pre-existing; tidak ada perubahan user yang dihapus atau ditimpa.
- Sprint 1 masih berstatus BELUM TERPENUHI pada entri sebelumnya karena belum ada diagnostics webcam fisik baru.
- Tidak ada `AGENTS.md` di root repository; instruksi yang tersedia berada di `docs/AGENTS.md`.

**Dikerjakan:**
- Membaca ulang instruksi, progress log, dokumen audit yang dirujuk, dan implementasi diagnostics pipeline aktual.
- Memverifikasi bahwa Sprint 1 sudah memiliki stage diagnostics bounded, raw/normalized pose counter, reason terpisah, timeout metadata/dimensi, dan cancellation.
- Menjalankan validasi statis serta test suite tanpa mengubah behavior tambahan.
- Mencatat perbedaan: audit lama masih menyebut 68 tests dan belum ada timeout/cancellation, sedangkan kode aktual memiliki 74 tests serta `videoReadiness` dengan timeout/cancellation. Kode aktual dipakai sebagai source of truth.

**File dibuat:**
- Tidak ada file kode baru pada sesi ini.

**File diubah:**
- `PROGRESS_LOG.md` (entri sesi ini saja).

**Terbukti lewat test:**
- `npm run lint`: PASS.
- `npm run build`: PASS, dengan warning ukuran bundle yang sudah diketahui.
- `npm test`: PASS, 8 test files dan 74 tests.

**Terbukti lewat runtime user:**
- Tidak ada bukti runtime user baru pada sesi ini.

**Masih asumsi atau belum terverifikasi:**
- Root cause fisik untuk landmark `N/A` belum dapat ditentukan tanpa values diagnostics baru dari browser dan webcam user.
- Permission, stream, metadata, dimensions, model loading, inference result, dan landmark fisik belum dapat diklaim PASS.

**Exit criteria:**
- BELUM TERPENUHI

**Alasan:**
- Sprint 1 hanya selesai bila tahap kegagalan pertama terkonfirmasi dari diagnostics runtime nyata, bukan dari test, lint, build, atau code inspection.

**Known issues:**
- Component/browser lifecycle tests tetap scope Sprint 2 dan tidak dimulai pada sesi ini.

**Rekomendasi satu langkah berikutnya:**
- User menjalankan Calibration Mode dan mengirim seluruh nilai diagnostics Sprint 1 beserta error Console/Network browser bila tersedia.

## 2026-07-12 — Sprint 1: Audit Ulang Dengan Instruksi Root

**Status awal:**
- Branch aktif `master` memiliki dirty worktree pre-existing yang dipertahankan.
- `AGENTS.md` sekarang berada di root repository; `docs/AGENTS.md` tidak lagi ada. Instruksi root dibaca penuh sebelum audit dan tidak mengubah sprint aktif.
- Sprint 1 tetap BELUM TERPENUHI karena tidak ada diagnostics webcam fisik baru dari user.

**Dikerjakan:**
- Membaca ulang `AGENTS.md` root, `PROGRESS_LOG.md`, README, dan dokumen audit/roadmap yang tersedia.
- Mengaudit source aktual dan memverifikasi diagnostics stage, raw/normalized pose counter, timeout readiness, cancellation, serta reason inference tetap terhubung ke `WebcamFeed` dan Calibration Panel.
- Menjalankan lint, build, dan seluruh test tanpa mengubah behavior atau threshold.

**File dibuat:**
- Tidak ada file baru pada sesi ini.

**File diubah:**
- `PROGRESS_LOG.md` (entri sesi ini saja).

**Terbukti lewat test:**
- `npm run lint`: PASS.
- `npm run build`: PASS, dengan warning ukuran bundle yang telah diketahui.
- `npm test`: PASS, 8 test files dan 74 tests.

**Terbukti lewat runtime user:**
- Tidak ada bukti runtime user baru pada sesi ini.

**Masih asumsi atau belum terverifikasi:**
- Penyebab fisik `missing_shoulders`/landmark `N/A` belum dapat dikonfirmasi.
- Permission, stream, video readiness, model load, inference result, dan landmark fisik belum dapat diklaim PASS.

**Exit criteria:**
- BELUM TERPENUHI

**Alasan:**
- Sprint 1 memerlukan stage kegagalan pertama dan reason spesifik dari diagnostics webcam nyata. Test dan static validation hanya membuktikan instrumentation tersedia, bukan perangkat fisik berhasil.

**Known issues:**
- Audit dokumen lama masih memuat status sebelum instrumentation Sprint 1; source aktual dan entri progress terbaru adalah acuan untuk perubahan tersebut.
- Component/browser lifecycle test tetap scope Sprint 2 dan tidak dimulai pada sesi ini.

**Rekomendasi satu langkah berikutnya:**
- User menjalankan Calibration Mode dan mengirim values diagnostics Sprint 1 beserta error Console/Network browser bila tersedia.

## 2026-07-12 — M1: Runtime Entry-Point Test Infrastructure

**Status awal:**
- User mengaktifkan AUTONOMOUS EXECUTION MODE dan secara eksplisit mengizinkan milestone independen lintas sprint roadmap.
- Pipeline fisik tetap belum memiliki bukti runtime user; tidak ada threshold yang diubah.

**Dikerjakan:**
- Menambahkan `jsdom` sebagai dev dependency untuk component lifecycle tests.
- Menambahkan test `WebcamFeed` aktual dengan mocked media stream, video readiness, pose model, canvas, rAF, dan Zustand.
- Memperbaiki stream yang resolve setelah cleanup agar langsung dihentikan.
- Mencegah hasil atau error inference yang selesai setelah unmount menimpa diagnostics cleanup.

**File dibuat:**
- `src/components/__tests__/WebcamFeed.test.jsx`
- `.agent/EXECUTION_PLAN.md`

**File diubah:**
- `package.json`
- `package-lock.json`
- `src/components/WebcamFeed.jsx`
- `PROGRESS_LOG.md`

**Terbukti lewat test:**
- Component test mencakup pose valid, pose kosong, inference reject, no-overlap while pending, unmount cleanup, dan StrictMode late-stream cleanup.
- `npm test`: PASS, 9 test files dan 79 tests.
- `npm run lint`: PASS.
- `npm run build`: PASS, warning bundle size tetap ada.

**Terbukti lewat runtime user:**
- Tidak ada bukti webcam fisik baru.

**Masih asumsi atau belum terverifikasi:**
- jsdom fake media bukan bukti akses kamera atau BlazePose fisik.
- Kualitas landmark, motion, dan browser/device behavior tetap menunggu satu sesi validasi manusia.

**Exit criteria:**
- M1 TERPENUHI.
- Sprint 1 physical exit criteria tetap BELUM TERPENUHI.

**Alasan:**
- Runtime entry point sekarang diuji secara browser-like, sementara bukti Tingkat A belum tersedia.

**Known issues:**
- Detector lifecycle global belum memiliki ownership/disposal eksplisit; dilanjutkan pada M2.

**Rekomendasi satu langkah berikutnya:**
- Lanjutkan M2: lifecycle detector dan proteksi asynchronous pipeline.

## 2026-07-12 — M2: Pipeline Lifecycle Ownership

**Status awal:**
- M1 component tests membuktikan lifecycle browser-like, tetapi detector TFJS masih global tanpa ownership eksplisit.

**Dikerjakan:**
- Mengubah pose detector menjadi shared initialization dengan lease acquisition/release.
- Menjadwalkan disposal setelah lease terakhir dilepas, sehingga StrictMode remount dapat memakai detector yang sama tanpa double creation.
- Menambahkan disposal untuk stream yang resolve setelah unmount dan mengabaikan result/error inference yang selesai setelah cleanup.

**File dibuat:**
- `src/pose/__tests__/poseDetector.test.js`

**File diubah:**
- `src/pose/poseDetector.js`
- `src/components/WebcamFeed.jsx`
- `src/components/__tests__/WebcamFeed.test.jsx`
- `.agent/EXECUTION_PLAN.md`
- `PROGRESS_LOG.md`

**Terbukti lewat test:**
- Concurrent detector acquisition hanya membuat satu detector.
- Detector dispose setelah lease terakhir dilepas.
- Inference diteruskan ke detector aktif.
- `npm test`: PASS, 10 test files dan 82 tests.
- `npm run lint`: PASS.
- `npm run build`: PASS, warning bundle size tetap ada.

**Terbukti lewat runtime user:**
- Tidak ada bukti webcam fisik baru.

**Masih asumsi atau belum terverifikasi:**
- Lifecycle actual WebGL/model di browser fisik belum divalidasi.

**Exit criteria:**
- M2 TERPENUHI.
- Sprint 1 physical exit criteria tetap BELUM TERPENUHI.

**Alasan:**
- Ownership dan late async cleanup telah diuji local, tetapi pose manusia nyata belum tersedia.

**Known issues:**
- Calibration state dan reset masih memiliki ownership tersebar; dilanjutkan pada M3.

**Rekomendasi satu langkah berikutnya:**
- Lanjutkan M3: satu source of truth calibration dan reset lifecycle.

## 2026-07-12 — M3: Calibration and Reset State Consolidation

**Status awal:**
- Calibration visibility masih memiliki state lokal App dan state store terpisah.

**Dikerjakan:**
- Menjadikan `calibrationOpen` di Zustand sebagai satu source of truth untuk mount tracking, combat suppression, dan panel calibration.
- Menambahkan `openCalibration`/`closeCalibration` serta metadata reset reason/timestamp/token.
- Memberi reset calibration repetition alasan eksplisit tanpa reset ganda pada panel mount/unmount.

**File dibuat:**
- Tidak ada.

**File diubah:**
- `src/App.jsx`
- `src/components/WebcamFeed.jsx`
- `src/components/CalibrationPanel.jsx`
- `src/store/gameStore.js`
- `src/store/__tests__/gameStoreMotionPipeline.test.js`
- `.agent/EXECUTION_PLAN.md`
- `PROGRESS_LOG.md`

**Terbukti lewat test:**
- Store test memverifikasi calibration enter/exit memakai satu state dan reset reason berurutan.
- `npm test`: PASS, 10 test files dan 83 tests.
- `npm run lint`: PASS.
- `npm run build`: PASS.

**Terbukti lewat runtime user:**
- Tidak ada bukti webcam fisik baru.

**Masih asumsi atau belum terverifikasi:**
- Transisi actual browser/device belum menjadi bukti kamera fisik.

**Exit criteria:**
- M3 TERPENUHI.

**Alasan:**
- State ownership dan reset path sudah terkonsolidasi serta diuji lokal.

**Known issues:**
- Round belum memiliki terminal timer/result lifecycle; dilanjutkan pada M4.

**Rekomendasi satu langkah berikutnya:**
- Lanjutkan M4: complete round domain.

## 2026-07-12 — M4: Complete Round Domain

**Status awal:**
- Store memiliki `timeLeft` tetapi belum memiliki writer, terminal result, atau restart lifecycle yang lengkap.

**Dikerjakan:**
- Menambahkan timer authoritative berbasis delta milliseconds.
- Menambahkan terminal `win`, `lose`, dan `draw` dari enemy HP, player HP, atau timeout.
- Menambahkan result overlay dan restart kembali ke menu.
- Menghapus stamina dari MVP state karena tidak memiliki gameplay behavior.

**File dibuat:**
- `src/store/__tests__/roundLifecycle.test.js`

**File diubah:**
- `src/store/constants.js`
- `src/store/gameStore.js`
- `src/App.jsx`
- `.agent/EXECUTION_PLAN.md`
- `PROGRESS_LOG.md`

**Terbukti lewat test:**
- Timer expiry menghasilkan draw; player KO enemy menghasilkan win; enemy KO player menghasilkan lose; reset menghapus terminal state.
- `npm test`: PASS, 11 test files dan 87 tests.
- `npm run lint`: PASS.
- `npm run build`: PASS.

**Terbukti lewat runtime user:**
- Tidak ada klaim aksi fisik menghasilkan terminal state.

**Masih asumsi atau belum terverifikasi:**
- Timer/terminal overlay belum diuji pada round fisik nyata.

**Exit criteria:**
- M4 TERPENUHI untuk domain dan UI local.

**Alasan:**
- Semua terminal path dan restart sekarang tersedia serta diuji.

**Known issues:**
- Enemy masih belum memiliki renderer/telegraph visual; dilanjutkan pada M5.

**Rekomendasi satu langkah berikutnya:**
- Lanjutkan M5: presentation gameplay dasar dan smoke-test environment.

## 2026-07-12 — M5: Playable Presentation and Smoke Environment

**Status awal:**
- Round domain sudah selesai, tetapi game belum memiliki enemy visual atau attack telegraph.
- Tidak ada executable Chromium/Chrome pada environment lokal.

**Dikerjakan:**
- Menambahkan canvas enemy renderer state-driven untuk idle/open/guard/windup/attack/recover/stunned/defeated.
- Menambahkan telegraph visual hanya ketika active enemy attack belum dodged.
- Menempatkan renderer dalam game arena tanpa menambah input movement atau data kamera.

**File dibuat:**
- `src/game/enemyRenderer.js`
- `src/components/EnemyArena.jsx`
- `src/game/__tests__/enemyRenderer.test.js`

**File diubah:**
- `src/App.jsx`
- `.agent/EXECUTION_PLAN.md`
- `PROGRESS_LOG.md`

**Terbukti lewat test:**
- Renderer test memverifikasi state presentation dan canvas drawing call path.
- `npm test`: PASS, 12 test files dan 89 tests.
- `npm run lint`: PASS.
- `npm run build`: PASS.

**Terbukti lewat runtime user:**
- Tidak ada bukti webcam fisik atau visual browser nyata.

**Masih asumsi atau belum terverifikasi:**
- Browser fake-media smoke tidak dapat dijalankan karena Chromium/Chrome tidak tersedia pada environment agent.
- Canvas visual belum dinilai secara subjektif oleh user.

**Exit criteria:**
- M5 TERPENUHI untuk implementation/test local; native browser smoke dicatat sebagai environment limitation.

**Alasan:**
- Semua pekerjaan code-level M5 selesai dan tested; browser executable adalah external environment requirement.

**Known issues:**
- Validation export belum membawa aggregate pipeline diagnostics; dilanjutkan pada M6.

**Rekomendasi satu langkah berikutnya:**
- Lanjutkan M6: validation bundle dan human gate terpadu.

## 2026-07-12 — M6: Validation Bundle and Human Gate

**Status awal:**
- Seluruh milestone independen M1-M5 selesai, tetapi tidak ada bukti webcam fisik Tingkat A.

**Dikerjakan:**
- Menambahkan FPS pose rata-rata bounded ke diagnostics.
- Menambahkan ukuran kamera dan FPS agregat ke calibration export tanpa video, frame, atau raw pose.
- Mengaktifkan export report ketika pipeline diagnostics tersedia.
- Membuat `USER_VALIDATION_REQUIRED.md` untuk satu sesi validasi fisik terpadu.
- Memperbarui README, testing strategy, dan execution plan agar mencerminkan test/component coverage aktual.

**File dibuat:**
- `USER_VALIDATION_REQUIRED.md`

**File diubah:**
- `src/components/WebcamFeed.jsx`
- `src/components/CalibrationPanel.jsx`
- `src/calibration/__tests__/calibrationExport.test.js`
- `README.md`
- `docs/SHADOWSTRIKE_TESTING_STRATEGY.md`
- `.agent/EXECUTION_PLAN.md`
- `PROGRESS_LOG.md`

**Terbukti lewat test:**
- Calibration export test memverifikasi ukuran kamera dan FPS agregat.
- `npm test`: PASS, 12 test files dan 89 tests.
- `npm run lint`: PASS.
- `npm run build`: PASS, warning bundle size tetap ada.

**Terbukti lewat runtime user:**
- Tidak ada bukti webcam fisik baru.

**Masih asumsi atau belum terverifikasi:**
- Pipeline fisik, motion manusia, left/right mapping, false positive/negative, latency feel, browser native, dan model TFHub di device user.

**Exit criteria:**
- M6 TERPENUHI.
- Definition of Done physical masih BELUM TERPENUHI dan berada di human validation gate.

**Alasan:**
- Semua pekerjaan independen telah selesai; sisa evidence hanya dapat dibuat oleh user dengan kamera dan gerakan fisik nyata.

**Known issues:**
- Native fake-media browser smoke tidak dijalankan karena Chromium/Chrome tidak tersedia pada environment agent.
- Build masih memberi warning bundle >500 kB; belum diprofilkan secara fisik sehingga tidak dioptimalkan spekulatif.

**Rekomendasi satu langkah berikutnya:**
- Jalankan satu sesi pada `USER_VALIDATION_REQUIRED.md`, export report agregat, lalu kirim paket diagnostics yang diminta.

## 2026-07-12 — M7: Targeted Pose Pipeline Diagnostic Recovery

**Status awal:**
- Bukti runtime user mengonfirmasi webcam aktif pada 640x480 dan pose loop sekitar 14.21 FPS.
- Calibration preflight tetap gagal dengan `requiredValid=false`, `invalidReason=missing_shoulders`, seluruh landmark upper-body/hip `N/A`, serta export tanpa scenario/repetition.
- Karena camera dan loop hidup tetapi landmark tidak tersedia, area investigasi dipersempit ke `estimatePoses()` sampai normalisasi, semantic mapping, score, dan diagnostics.

**Dikerjakan:**
- Mengaudit package `@tensorflow-models/pose-detection` terpasang: `estimatePoses()` mengembalikan `Promise<Pose[]>`; BlazePose TFJS menulis `keypoints` bernama snake_case (`left_shoulder` dan seterusnya) dengan confidence pada `score`.
- Memperbarui adapter untuk mengambil pose pertama dari `Pose[]`, menangani array kosong/pose tanpa keypoints, menormalkan alias camelCase/hyphen, dan memilih confidence finite dari `score`, lalu `visibility`, `confidence`, atau `presence`.
- Menambahkan snapshot bounded dari hasil raw hingga pose normalisasi dan detector: count pose/keypoint, first keypoint metadata finite, maksimum 40 nama, presence/score landmark wajib, dan status pipeline deterministik.
- Menambahkan export `pipelineDiagnosticSnapshot` sebelum scenario calibration dimulai. Snapshot memuat stage/failure, counters/error, video/model/loop, tidak memuat video/image/frame/raw pose.
- Mengganti protokol human validation menjadi satu langkah: buka Calibration Mode 10 detik, klik `Export Pipeline Diagnostic`, kirim satu JSON.

**File dibuat:**
- Tidak ada file baru.

**File diubah:**
- `src/pose/poseAdapter.js`
- `src/calibration/calibrationDiagnostics.js`
- `src/calibration/calibrationExport.js`
- `src/components/WebcamFeed.jsx`
- `src/components/CalibrationPanel.jsx`
- `src/pose/__tests__/poseAdapter.test.js`
- `src/calibration/__tests__/calibrationDiagnostics.test.js`
- `src/calibration/__tests__/calibrationExport.test.js`
- `src/components/__tests__/WebcamFeed.test.jsx`
- `.agent/EXECUTION_PLAN.md`
- `USER_VALIDATION_REQUIRED.md`
- `PROGRESS_LOG.md`

**Terbukti lewat test:**
- `Pose[]` snake_case, score tanpa visibility, pose kosong, pose tanpa keypoints, nama tidak dikenal, score hilang, score rendah, landmark valid, detector forwarding, Zustand diagnostics, export pre-scenario, bounded names, dan tanpa `NaN`/raw frame diuji.
- Targeted test: PASS, 4 file dan 36 tests.
- `npm run lint`: PASS.
- `npm test`: PASS, 12 file dan 100 tests.
- `npm run build`: PASS. Warning ukuran bundle lebih dari 500 kB tetap ada dan tidak terkait patch ini.
- `git diff --check`: PASS.

**Terbukti lewat runtime user:**
- Hanya webcam 640x480 dan loop sekitar 14.21 FPS. Ini bukan bukti keypoint BlazePose valid.

**Root cause confirmed:**
- Export lama tidak menyimpan bukti raw keypoint, semantic presence, atau score sehingga tidak dapat membedakan hasil inference kosong, keypoint tanpa score, dan mapping gagal.

**Root cause hypothesis:**
- Runtime berikutnya akan membedakan: `no_pose_detected`, `pose_has_no_keypoints`, `keypoint_names_unmapped`, `keypoint_scores_missing`, `required_keypoints_low_score`, `normalized_pose_valid`, atau `detector_not_receiving_pose`. Belum ada yang boleh diklaim sebagai akar masalah fisik.

**Exit criteria:**
- M7 code/test TERPENUHI setelah full validation lokal.
- Definition of Done physical BELUM TERPENUHI; status `READY FOR USER VALIDATION` menunggu satu file JSON.

**Rekomendasi satu langkah berikutnya:**
- Buka Calibration Mode selama 10 detik, klik `Export Pipeline Diagnostic`, lalu kirim satu JSON yang diunduh.

## 2026-07-12 — M8: Canonical Keypoint Schema Alignment

**Status awal:**
- Bukti webcam user yang baru membuktikan `rawPoseCount=1`, `rawKeypointCount=33`, seluruh nama BlazePose tersedia, `poseFrames=1342`, `detectorFrames=1342`, dan tidak ada inference error pada 18.18 FPS.
- Namun `firstKeypointXFinite/YFinite=false`, seluruh confidence landmark wajib `null`, dan status `keypoint_scores_missing`. Kamera, model, person detection, name mapping, serta forwarding detector bukan lagi hipotesis kegagalan utama.

**Root cause yang confirmed:**
- Adapter lama mengubah koordinat tidak finite menjadi `0`, tidak mengeluarkan `visibility`, dan diagnostics hanya memeriksa field raw langsung. Kontrak internal tidak menyatakan perbedaan antara koordinat hilang, score hilang, dan schema nested.
- Package yang terpasang mendeklarasikan `estimatePoses(): Promise<Pose[]>` dengan `keypoints` direct `{ name, x, y, z?, score? }` dalam pixel video. Bentuk payload fisik yang menghasilkan numerical `null` belum diketahui; export lama tidak menyimpan daftar key-nya.

**Dikerjakan:**
- Menetapkan schema canonical: `{ name, x, y, z, score, visibility }`, dengan `x/y` finite atau `null`, `z` finite atau `null`, dan coordinate units `video_pixels`.
- Menjadikan `poseAdapter` satu-satunya boundary fallback: direct coordinates didahulukan, `position.{x,y,z}` hanya sebagai compatibility fallback; `score` dan `visibility` saling fallback jika salah satunya tidak tersedia.
- Menghapus zero coercion agar data hilang tidak berubah menjadi koordinat valid palsu.
- Memperbarui motion detector dan pose renderer untuk menolak x/y/score tidak finite.
- Menambahkan status `keypoint_coordinates_missing` sebelum `keypoint_scores_missing` dan membuat readiness mensyaratkan nama, x/y finite, dan confidence finite di atas threshold yang sudah ada.
- Menambahkan bounded export schema diagnostics raw/canonical dan finite status per landmark wajib; tidak ada raw pose array, video, atau frame.
- Mendokumentasikan audit schema per module di execution plan dan menyederhanakan ulang satu sesi validation menjadi satu export JSON.

**File diubah:**
- `src/pose/poseAdapter.js`
- `src/pose/motionDetector.js`
- `src/utils/drawPose.js`
- `src/calibration/calibrationDiagnostics.js`
- `src/calibration/calibrationExport.js`
- `src/components/WebcamFeed.jsx`
- `src/components/CalibrationPanel.jsx`
- `src/pose/__tests__/poseAdapter.test.js`
- `src/calibration/__tests__/calibrationDiagnostics.test.js`
- `src/calibration/__tests__/calibrationExport.test.js`
- `src/components/__tests__/WebcamFeed.test.jsx`
- `.agent/EXECUTION_PLAN.md`
- `USER_VALIDATION_REQUIRED.md`
- `PROGRESS_LOG.md`

**Terbukti lewat test:**
- Fixture BlazePose 33-keypoint direct, score tanpa visibility, visibility tanpa score, nested `position`, canonical x/y/z preservation, coordinate-missing versus score-missing, valid landmark preflight, motion detector forwarding, bounded export, dan privacy/no-NaN diuji.
- `npm run lint`: PASS.
- `npm test`: PASS, 12 file dan 107 tests.
- `npm run test:motion`: PASS, 1 file dan 32 tests.
- `npm run build`: PASS; warning bundle >500 kB tetap ada dan tidak terkait patch.
- `git diff --check`: PASS.

**Belum dapat diverifikasi:**
- Apakah perangkat user mengirim direct field yang kosong, `position` nested, atau bentuk nonstandard lain. Export baru `rawFirstKeypointKeys` dan raw/canonical finite fields adalah bukti yang diperlukan.
- Tidak ada klaim bahwa expected `normalized_pose_valid` sudah tercapai secara fisik.

**Exit criteria:**
- M8 code/test TERPENUHI.
- Status keseluruhan: `READY FOR USER VALIDATION`; satu JSON baru diperlukan sebelum motion threshold atau behavior deteksi berubah.

**Rekomendasi satu langkah berikutnya:**
- Buka Calibration Mode selama 10 detik, klik `Export Pipeline Diagnostic`, lalu kirim satu JSON yang diunduh.
