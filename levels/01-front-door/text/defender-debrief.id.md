## Catatan Bab II: Pintu Depan Terkunci

**Login root lewat SSH.** Akun `root` ada di setiap mesin Linux, sehingga membiarkannya terbuka sama saja menyerahkan separuh kredensial.

**File drop-in selalu menang.** Pengaturan lemah tersembunyi di `/etc/ssh/sshd_config.d/00-legacy.conf`, bukan di file utama. `sshd -T` selalu memperlihatkan konfigurasi *efektif*, dan `sshd -t` mencegah salah ketik sebelum reload.

**Prinsip *least privilege* untuk `sudo`.** `NOPASSWD: ALL` menjadikan akun `deploy` setara `root`. Membatasinya hanya ke `/usr/local/bin/restart-app` menjaga layanan tetap hidup sekaligus menutup celah eskalasi. Lanjut ke **Bab III · Aliran Dana Gelap** untuk menyegel buku besar terakhir.
