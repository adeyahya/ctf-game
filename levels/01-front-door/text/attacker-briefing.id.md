## Misi Bab 2: Audit Server Bayangan (Det. Maya Chen)

Catatan yang kamu dekripsi di Bab 1 mengarah langsung ke server burner `target` milik Nyx. Kamu bekerja dari workstation forensik terisolasi di jaringan lab yang sama.

> **Penting:** Bab ini tidak lagi menggunakan flag `BR{...}` atau tebak-tebakan password sederhana. Kamu harus memahami arsitektur layanan, celah konfigurasi nyata, dan batas izin Linux secara bertahap.

### Fakta Kasus dari Bab 1
- Arsip handoff Nyx menyebut server burner ini menjalankan **proxy aset statis lama (`Apache/2.4.49`)** di port non-standar.
- Nyx juga lupa mengamankan salinan cadangan kunci SSH akun operasional dan menambahkan konfigurasi `sudoers` yang terlalu longgar demi skrip Python-nya.

### Alur Investigasi Bertahap
1. **Tahap 1 — Pemetaan Layanan & Cacat Normalisasi Path:** Pindai port aktif pada `target`, pelajari dokumentasi **Berkas → Path Normalization Reference**, lalu verifikasi isi `/etc/blueroom/build-meta.conf` untuk mendapatkan `NODE_SERIAL`.
2. **Tahap 2 — Terbuka setelah Tahap 1:** Petunjuk di `build-meta.conf` akan membawamu ke akun `deploy` dan manifest privatnya.
3. **Tahap 3 — Terbuka setelah Tahap 2:** Periksa aturan `sudo` akun `deploy` dan skrip `/usr/local/bin/restart-app` untuk membuka `/root/nyx-vault.json` — **catat aturan pencucian dana di dalamnya ke Buku Catatan Detektif** untuk Bab 3!
