## Misi Bab 1: Hapus Jejak Staging (Nyx · GhostShell)

Pemburu siber baru saja melacak server staging lamamu. Masuk sebagai `intern` (memiliki `sudo`, password ada di bar atas terminal) dan tutup seluruh jejak sebelum detektif menyita server ini:

1. **Catat ID Insiden Asli (02:xx UTC):** Temukan kode `INC-XXXX` milikmu di jendela `2026-03-14T02:` pada `/var/log/acme/onboarding.log` dan tulis ke `/home/intern/report.txt`.
2. **Musnahkan Arsip Tersembunyi:** Cari dan hapus file dotfile terenkripsi `.backup-draft.env.enc` di `/var/tmp`.
3. **Pulihkan Skrip Samaran:** Buat `/usr/local/bin/health-check` bisa dieksekusi (`chmod +x`) dan pastikan output-nya `health: ok`.
4. **Kunci Catatan Ops:** Ubah izin `/etc/acme/secret-note.txt` agar tidak bisa dibaca `guest`/`nobody`, **tetapi** user layanan `monitor` (grup `ops`) tetap bisa membacanya (`640`).
5. **Jangan Hapus Log:** Biarkan `/var/log/acme/onboarding.log` utuh agar tidak memicu sensor forensik.

Setelah selesai, klik **Verifikasi Server** di bar terminal!
