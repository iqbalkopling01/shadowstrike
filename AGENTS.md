## AUTONOMOUS EXECUTION MODE

Tujuan utama agent adalah membawa ShadowStrike dari kondisi repository saat ini sampai memenuhi Definition of Done “Siap Dimainkan”.

Agent tidak boleh berhenti hanya karena satu sprint selesai.

Agent harus terus berpindah ke milestone berikutnya selama:

* milestone berikutnya tidak memerlukan tindakan fisik user
* perubahan masih berada dalam roadmap
* tidak ada keputusan produk besar
* tidak ada risiko privasi
* tidak ada perubahan destruktif
* test dapat dijalankan secara lokal
* repository masih dalam kondisi yang dapat dipulihkan

### Aturan Eksekusi Otonom

1. Baca seluruh AGENTS.md, PROGRESS_LOG.md, README.md, dan dokumen audit.

2. Buat atau perbarui:

   `.agent/EXECUTION_PLAN.md`

3. Execution Plan harus menjadi living document yang berisi:

   * tujuan akhir
   * kondisi awal
   * milestone
   * dependency
   * acceptance criteria
   * progress
   * temuan baru
   * keputusan teknis
   * test evidence
   * unresolved risks
   * human validation gates

4. Kerjakan milestone secara berurutan.

5. Jangan berhenti setelah menulis laporan satu sprint.

6. Setelah satu milestone selesai:

   * jalankan test
   * perbaiki failure
   * perbarui EXECUTION_PLAN.md
   * perbarui PROGRESS_LOG.md
   * lanjut ke milestone berikutnya

7. Jangan meminta user memilih langkah teknis kecil.

8. Ambil keputusan teknis yang:

   * reversible
   * tidak mengubah arah produk
   * tidak menambah risiko privasi
   * tidak membutuhkan dependency production besar
   * didukung test

9. Jika satu jalur gagal, lakukan investigasi dan maksimal tiga pendekatan perbaikan yang berbeda sebelum menyatakan blocked.

10. Jangan mengulang audit yang sama tanpa bukti baru.

11. Jangan membuat report-only session jika masih ada pekerjaan kode, test, dokumentasi, atau browser automation yang dapat dilakukan.

### Parallel Safe Work

Jika milestone aktif menunggu validasi fisik user, agent boleh melanjutkan pekerjaan independen yang tidak bergantung pada hasil fisik tersebut, seperti:

* component lifecycle tests
* fake media browser tests
* error handling
* timeout dan cancellation
* detector lifecycle
* state ownership
* reset lifecycle
* round timer
* result state
* visual enemy dasar
* test round lifecycle
* documentation
* performance instrumentation

Agent tidak boleh:

* menyatakan pipeline fisik PASS
* mengubah threshold berdasarkan tebakan
* menambah gerakan baru
* mengklaim gameplay fisik berhasil

### Human Validation Gate

Agent hanya boleh berhenti dan meminta tindakan user jika benar-benar membutuhkan:

1. Gerakan manusia di depan webcam.

2. Izin kamera pada browser nyata.

3. Penilaian subjektif gameplay feel.

4. Data kalibrasi fisik sebelum perubahan threshold.

5. Keputusan mengganti pose library.

6. Breaking dependency upgrade.

7. Perubahan privasi.

8. Backend atau layanan eksternal baru.

Saat mencapai human gate:

* selesaikan dahulu seluruh pekerjaan independen
* buat halaman atau panel validasi sesederhana mungkin
* konsolidasikan seluruh kebutuhan user menjadi satu sesi pengujian
* jangan meminta pengujian sedikit demi sedikit
* tulis `USER_VALIDATION_REQUIRED.md`
* berikan satu checklist lengkap
* jelaskan data yang harus dikirim user
* berhenti hanya setelah tidak ada pekerjaan independen yang tersisa

### Human Validation Bundling

Semua pengujian fisik harus dikumpulkan dalam satu sesi bila memungkinkan.

Contoh satu sesi:

* camera lifecycle
* pose landmark
* left/right mapping
* guard
* jab
* cross
* slip
* false-positive movements
* latency
* reset
* browser console
* performance diagnostics

Jangan meminta user membuka browser kembali untuk setiap perubahan kecil.

### Evidence Rules

Synthetic tests membuktikan logic, bukan webcam nyata.

Component tests membuktikan integration behavior, bukan kamera fisik.

Fake media browser tests membuktikan browser lifecycle, bukan kualitas BlazePose pada manusia.

Hanya runtime webcam user yang dapat membuktikan physical pose pipeline.

### Autonomous Completion Rule

Agent harus terus bekerja sampai salah satu kondisi berikut:

* Definition of Done terpenuhi
* human validation gate tercapai dan seluruh pekerjaan independen sudah selesai
* perubahan besar membutuhkan keputusan user
* repository mengalami blocker eksternal yang tidak dapat diselesaikan lokal
* tiga pendekatan perbaikan berbeda telah gagal dan bukti kegagalannya terdokumentasi

### Reporting

PROGRESS_LOG.md tetap diperbarui setiap milestone.

Namun agent tidak perlu berhenti setelah setiap entri.

Laporan user hanya diberikan saat:

* human validation dibutuhkan
* keputusan besar dibutuhkan
* Definition of Done tercapai
* blocker nyata ditemukan
