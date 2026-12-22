# Jawaban formulir keamanan data (Play) dan label privasi (App Store)

Dasar: progres disimpan di perangkat. Main bareng online memakai Firebase (Google) milik Meiko dengan login anonim, dan di aplikasi mati sampai orang dewasa menyalakannya.

## Pertanyaan umum

| Pertanyaan di Play Console | Jawaban |
|---|---|
| Apakah aplikasi mengumpulkan atau membagikan data pengguna? | Ya |
| Apakah semua data dienkripsi saat dikirim? | Ya |
| Apakah pengguna bisa meminta penghapusan data? | Ya (tombol "Hapus data online" di Mode Orang Tua, atau email) |

## Jenis data

| Jenis data di formulir | Dikumpulkan | Dibagikan | Wajib/opsional | Tujuan |
|---|---|---|---|---|
| Info pribadi: ID pengguna (ID anonim acak) | Ya | Tidak | Opsional | Fungsi aplikasi |
| Aktivitas aplikasi: tindakan lain (level, skor, avatar, teman, klub, rumah, laporan pemain) | Ya | Tidak | Opsional | Fungsi aplikasi; pencegahan penipuan dan keamanan |
| ID perangkat atau ID lainnya (pemeriksaan App Check / reCAPTCHA) | Ya | Tidak | Opsional | Pencegahan penipuan dan keamanan |
| Nama, email, nomor HP, alamat, lokasi | Tidak | - | - | - |
| Pesan: pesan dalam aplikasi lainnya (kalimat siap pakai dan emote) | Ya | Tidak | Opsional | Fungsi aplikasi |
| Foto, video, audio, kontak, file, email/SMS | Tidak | - | - | - |
| Info keuangan / pembelian | Tidak | - | - | - |

- "Opsional" karena semua game bisa dimainkan tanpa menyalakan online.
- Tidak ada iklan, tidak ada ID iklan (AD_ID), tidak ada analitik.
- App Store "Privacy Nutrition Label": "Data Not Linked to You" untuk User ID, Gameplay Content, dan Device ID, tujuan "App Functionality". Tidak ada "Data Used to Track You".
