## Catatan Bab I: Jejak Staging Terhapus

**Membaca log sebelum menebak.** `/var/log/acme/onboarding.log` merangkum seluruh situasi hanya dalam 20 baris: draf terselip di `/var/tmp`, skrip yang lupa diberi izin eksekusi, insiden `INC-4092`, dan catatan rahasia yang terbuka lebar.

**Dotfile tersembunyi.** Nama file berawalan `.` tersembunyi dari `ls` biasa, tetapi detektif selalu menjalankan `ls -la`. File draf di `/tmp` dan `/var/tmp` adalah sumber kebocoran paling klasik.

**Izin eksekusi vs. izin baca.** Skrip butuh bit `x` (`chmod +x`) agar bisa berjalan. File rahasia yang tetap harus dibaca oleh grup layanan memakai `640` — bukan `644` (bocor ke semua orang) dan bukan `600` (mematikan layanan samaran). Lanjut ke **Bab II · Pintu Depan**.
