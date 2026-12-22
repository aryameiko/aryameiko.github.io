# Cumie untuk Android dan iOS

Folder ini membungkus game Cumie (versi web di `cumie-3d/`) menjadi aplikasi Android dan iOS memakai [Capacitor](https://capacitorjs.com) 9.

- ID aplikasi: `com.cumie.game` (berbeda dari app CUMIE lain milik Meiko)
- Nama: Cumie
- Ikon dan splash: `resources/` (dibuat dari logo Cumie)
- Aset toko: `store/` (ikon 512, feature graphic 1024x500, screenshot HP/iPhone/iPad, teks toko ID/EN, jawaban keamanan data)
- Kebijakan privasi: https://aryameiko.github.io/cumie-3d/privacy.html

## APK uji otomatis (tanpa install apa pun)

Setiap kali `cumie-3d/` atau folder ini berubah di GitHub, workflow **Cumie Android** membuat APK uji.
Buka tab **Actions** di repo, pilih run terbaru "Cumie Android", unduh `cumie-apk-uji`, lalu pasang di HP Android
(izinkan "pasang dari sumber tidak dikenal"). Bisa juga dijalankan manual lewat tombol **Run workflow**.

## Rilis ke Google Play (AAB)

Caranya sama dengan aplikasi CUMIE yang satunya:

1. Workflow **Cumie Android** membuat AAB yang belum ditandatangani dan menyimpannya sebagai rilis draf (hanya terlihat oleh pemilik repo).
2. AAB ditandatangani di luar GitHub memakai upload key `cumie-game-upload.jks`. Kunci dan kata sandinya TIDAK boleh masuk repo ini, karena repo ini publik.
3. AAB bertanda tangan diunggah ke Play Console.

`versionCode` otomatis memakai nomor run workflow, `versionName` diambil dari `package.json`.

## Rilis ke App Store (iOS)

Butuh Mac dengan Xcode dan akun Apple Developer (USD 99/tahun).

```
npm install
npm run ios          # membuat www/ lalu sinkron ke proyek iOS
npx cap add ios      # sekali saja, kalau folder ios/ belum ada
npm run assets -- --ios
npx cap open ios     # buka di Xcode, atur Team, lalu Product → Archive
```

Pilih kategori Kids (9–11) dan isi label privasi dari `store/data-safety.md`.
Catatan Kids Category: tombol yang membuka WhatsApp sebaiknya diberi gerbang orang tua dulu.

## Membuat sendiri di komputer (Android Studio)

```
npm install
npm run web          # membuat www/ dari game
npx cap add android  # sekali saja
npm run assets -- --android
npx cap sync android
npx cap open android # buka di Android Studio, lalu Run
```

## Main bareng online di aplikasi

Aplikasi memakai Firebase yang sama dengan versi web. `server.hostname` di `capacitor.config.json` diisi domain situs ini,
supaya kunci App Check (reCAPTCHA Enterprise) milik situs juga berlaku di aplikasi. Isi game tetap dibaca dari dalam aplikasi.

Di aplikasi, main bareng online mati sejak awal. Orang tua menyalakannya di Pengaturan, Mode Orang Tua (soal hitungan + tahun lahir).
Tautan keluar (WhatsApp) juga melewati gerbang yang sama.
