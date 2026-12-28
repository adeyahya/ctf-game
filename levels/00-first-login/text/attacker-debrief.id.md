## Catatan Bab I: Jejak Pertama Terbuka

Tanpa eksploit rumit atau akses `root`, akun `guest` biasa sudah cukup untuk membongkar dua bukti kunci — murni dari enumerasi Linux dasar:

**Log sebagai peta kasus.** File log yang mudah dibaca sering membocorkan lokasi file sensitif, nama layanan, dan kesalahan konfigurasi yang ditinggalkan terburu-buru oleh pelaku.

**Dotfile tersembunyi di `/var/tmp`.** Awalan titik (`.backup-draft.env`) sama sekali bukan keamanan; siapa pun yang menjalankan `ls -la` atau `find` langsung menemukannya.

**File *world-readable* (`644`).** Setiap kali digit terakhir izin file bernilai `4` atau lebih, *semua* akun lokal bisa membacanya. Jejak dari server ini membawa Det. Maya Chen langsung ke **Bab II · Pintu Depan**.
