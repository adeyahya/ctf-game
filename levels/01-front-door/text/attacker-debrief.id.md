## Catatan Bab II: Server Burner Tembus

Dua flag berhasil diamankan. Setiap langkah yang kamu pakai membuka celah nyata di server burner milik Nyx:

**Login password di SSH.** `target` membiarkan `PasswordAuthentication yes` aktif di `/etc/ssh/sshd_config.d/00-legacy.conf`. Begitu akun `deploy` memakai password pasaran, serangan wordlist otomatis langsung membuka shell dalam hitungan detik.

**Aturan `sudo` yang terlalu longgar.** Setelah masuk sebagai `deploy`, `sudo -l` menampilkan `deploy ALL=(ALL) NOPASSWD: ALL` di `/etc/sudoers.d/deploy`. Padahal otomasi hanya butuh `/usr/local/bin/restart-app` — izin `ALL` mengubah satu akun lemah menjadi akses `root` penuh.

Dari server burner inilah jejak akun keuangan Nyx terlacak menuju **Bab III · Aliran Dana Gelap**.
