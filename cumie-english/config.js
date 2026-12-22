/* Isi dua baris ini dari Supabase > Project Settings > API Keys (atau tombol "Connect").
   Pakai "Publishable key" (sb_publishable_...) atau "anon public" key. Keduanya aman dipasang di web.
   JANGAN pakai "secret" atau "service_role" key. */
window.CUMIE_CFG = {
  url: "",   // contoh: "https://abcdefgh.supabase.co"
  key: "",   // contoh: "sb_publishable_xxxxxxxx"
  guest: true,  // pemain langsung masuk sebagai tamu tanpa email
  vapid: "",    // OPSIONAL untuk notifikasi push: "Public key" VAPID (lihat README bagian Pengingat)
  ai: false     // OPSIONAL: ubah ke true setelah fungsi server "ngobrol" dipasang (lihat README bagian Ngobrol AI)
};
