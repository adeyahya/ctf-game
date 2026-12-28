## Misi Bab 1 (Hardcore DFIR): Korelasi Log, Git & Kriptografi

Buronan **Nyx** meninggalkan server staging `acme-stage` secara tergesa-gesa, lengkap dengan jejak palsu untuk mengecoh penyidik.

> **Aturan Main:** Tidak ada shortcut `BR{}` dan tidak ada perintah jawaban siap-salin. Buka tab **Belajar → Panduan Tools** untuk mempelajari cara kerja `grep`, `awk`, `uniq`, `git`, `sha256sum`, `base64`, dan `openssl`, lalu susun sendiri perintah analisismu!

### Fakta Cerita (Kunci Memecahkan Pengecoh)
- Rekaman CCTV dan catatan ISP memastikan Nyx aktif pada **`2026-03-14`** di rentang **`02:00–03:00 UTC`**.
- Di rentang jam tersebut pun terdapat **3 insiden pengecoh** dari IP lain. Satu-satunya ciri khas Nyx menurut log ISP: **IP-nya sempat gagal password SSH tepat 3 kali lalu berhasil login (`Accepted password`)**, sebelum memicu insiden di `/var/log/acme/onboarding.log` dalam 2 menit berikutnya.
- Sumber log yang tersedia: `/var/log/acme/auth-audit.log` dan `/var/log/acme/onboarding.log`.

Verifikasi **3 Tahap Bukti** secara berurutan di bar terminal — setiap bukti yang lolos akan membuka petunjuk cerita selanjutnya!
