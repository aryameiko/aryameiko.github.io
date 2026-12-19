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

## Rilis ke Google Play (AAB bertanda tangan)

1. Buat kunci rilis sekali saja (simpan baik-baik, jangan sampai hilang):
   `keytool -genkey -v -keystore cumie-release.jks -alias cumie -keyalg RSA -keysize 2048 -validity 10000`
2. Di repo GitHub: Settings → Secrets and variables → Actions, tambahkan:
   - `CUMIE_KEYSTORE_B64`: isi file `.jks` dalam base64 (`base64 -w0 cumie-release.jks`)
   - `CUMIE_KEYSTORE_PASS` dan `CUMIE_KEY_PASS`: kata sandi yang dipakai di langkah 1
3. Jalankan workflow **Cumie Android** lagi. Hasilnya juga berisi `cumie-release-aab` untuk diunggah ke Play Console.
4. Di Play Console: buat aplikasi baru, pilih target usia 6–12 (program "Dirancang untuk Keluarga"),
   isi formulir keamanan data dari `store/data-safety.md`, rating konten IARC, dan teks dari `store/listing-id.md`.
   Akun developer Google Play perlu dibayar sekali (USD 25) dan untuk akun pribadi baru ada uji tertutup 12 penguji selama 14 hari sebelum rilis produksi.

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

Aplikasi memakai Firebase yang sama dengan versi web (Realtime Database + login anonim).
Kalau App Check dipaksa aktif (enforce) untuk Realtime Database, tambahkan domain `localhost` ke daftar domain kunci reCAPTCHA Enterprise
di Google Cloud Console, karena aplikasi berjalan dari `https://localhost`. Untuk rilis toko, lebih kuat memakai penyedia App Check Play Integrity (Android) dan App Attest (iOS).
