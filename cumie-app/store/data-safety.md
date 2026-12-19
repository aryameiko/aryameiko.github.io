# Jawaban formulir keamanan data (Play) dan label privasi (App Store)

Dasar: Cumie menyimpan progres di perangkat. Main bareng online memakai Firebase (Google) milik Meiko dengan login anonim.

| Data | Dikumpulkan? | Untuk apa | Dibagikan ke pihak ketiga? |
|---|---|---|---|
| Nama, email, nomor HP, alamat, lokasi | Tidak | - | - |
| Foto, video, audio, kontak, file | Tidak | - | - |
| ID pengguna acak (login anonim Firebase) | Ya | Fungsi aplikasi (main bareng) | Tidak (Firebase hanya pemroses data) |
| Nama panggilan otomatis, tampilan avatar, level, skor, kode teman, klub, susunan rumah | Ya | Fungsi aplikasi (teman, peringkat, kampung) | Tidak |
| Laporan pemain (alasan pilihan) | Ya | Keamanan | Tidak |
| Data pembayaran | Tidak (tidak ada pembelian) | - | - |
| Iklan / pelacakan | Tidak | - | - |

- Data dienkripsi saat dikirim (HTTPS).
- Pengguna bisa meminta penghapusan data online lewat kontak pengembang di halaman toko.
- App Store "Privacy Nutrition Label": pilih "Data Not Linked to You" untuk User ID dan Gameplay Content, tujuan "App Functionality". Tidak ada "Data Used to Track You".
- Program "Designed for Families" (Play) dan Kids Category (App Store): tanpa iklan, tanpa link keluar tanpa gerbang orang tua (tombol Ajak teman WhatsApp sebaiknya diberi gerbang orang tua sebelum rilis di Kids Category App Store).
