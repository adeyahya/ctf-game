## Misi Bab 2: Kunci Rapat Server Bayangan (Nyx · GhostShell)

Para pemburu melacak jejak Bab 1 sampai ke server burner ini! Masuk sebagai `admin` (`sudo` tersedia) dan tutup seluruh celah keamanan **tanpa mematikan layanan samaran**:

1. **Tambal Cacat Normalisasi Path HTTP:** Edit `/etc/blueroom/httpd.conf` dan ubah `ALLOW_LEGACY_NORMALIZE=no` (endpoint `/health` di port 8080 harus tetap 200 OK).
2. **Hapus Salinan Kunci SSH Bocor:** Hapus `/home/deploy/.ssh/id_ed25519.bak` yang *world-readable*.
3. **Kunci OpenSSH:** Matikan `PermitRootLogin` dan `PasswordAuthentication` (cek drop-in `/etc/ssh/sshd_config.d/00-legacy.conf`), lalu uji `sudo sshd -t` dan reload (`sudo kill -HUP 1`).
4. **Sanitasi `sudoers`:** Hapus baris `Defaults env_keep += "PYTHONPATH"` dari `/etc/sudoers.d/deploy` namun pertahankan izin `NOPASSWD: /usr/local/bin/restart-app` agar CI tetap jalan.
5. **Kunci Rahasia Aplikasi:** Ubah izin `/etc/blueroom/secrets.env` menjadi `640` (`root:app`) agar user `app` tetap bisa membacanya tapi user lain ditolak.

Klik **Verifikasi Server** setelah selesai!
