# ShadowStrike

ShadowStrike adalah prototype game shadowboxing single-player berbasis browser. Aplikasi menggunakan webcam, BlazePose melalui TensorFlow.js, motion detector berbasis landmark, Zustand, dan HTML canvas. Seluruh aplikasi berjalan client-side.

## Status Saat Ini

Logic jab, cross, slip, combat, enemy AI, round lifecycle, canvas enemy renderer, dan calibration harness telah diimplementasikan. Runtime entry point juga diuji dengan mocked media/pose melalui jsdom. Pipeline kamera/pose fisik tetap belum terverifikasi; jangan menganggap gameplay webcam sudah siap produksi.

Model BlazePose TFJS dimuat dari TFHub saat pertama kali dipakai. Aplikasi tidak mengunggah webcam video atau image; calibration export disimpan lokal dan berisi agregat hasil/konfigurasi, bukan frame kamera.

## Development

```bash
npm install
npm run dev
npm run lint
npm test
npm run test:motion
npm run build
```

`npm run test:e2e` dan `npm run test:coverage` belum tersedia.

## Known Limitations

- Physical webcam, pose inference, browser compatibility, dan mobile support belum diverifikasi end-to-end.
- Round timer, result screen, enemy visual rendering, dan audio feedback belum lengkap.
- Test suite memasang `WebcamFeed` dengan mocked media/pose, tetapi belum memiliki bukti browser native atau webcam fisik.
- Production build saat ini menghasilkan satu bundle JavaScript besar karena TensorFlow.js/pose dependencies.

## Technical Documentation

- [Project audit](docs/SHADOWSTRIKE_PROJECT_AUDIT.md)
- [Architecture](docs/SHADOWSTRIKE_ARCHITECTURE.md)
- [Testing strategy](docs/SHADOWSTRIKE_TESTING_STRATEGY.md)
- [Technical debt and roadmap](docs/SHADOWSTRIKE_TECHNICAL_DEBT_AND_ROADMAP.md)
- [Human validation bundle](USER_VALIDATION_REQUIRED.md)
