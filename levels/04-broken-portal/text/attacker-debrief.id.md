## Catatan Buku II · Bab 2: Keamanan Web & API

Kamu baru saja menguji dan memahami 3 pelajaran inti **OWASP API Security**:
- **Broken Object Level Authorization (IDOR):** Autentikasi saja (punya JWT valid) tidak cukup — setiap endpoint objek (`/api/shipments/<id>`) wajib memeriksa bahwa `objek.owner == token.sub`.
- **Bahaya Kunci HMAC Lemah & Endpoint Diagnostik:** Jika secret HS256 pendek atau berasal dari kamus kata, tanda tangan JWT dapat diverifikasi secara offline dan dimanipulasi. Gunakan selalu secret acak minimal 256-bit (32 byte) dan matikan endpoint debug di produksi.
- **Korelasi Audit API:** Data produksi jarang muat dalam satu halaman; otomasi `curl` + `jq` lintas halaman adalah skill wajib analis keamanan.

Lanjut ke **Buku II · Bab 3 (Hantu di Memori)** — penutup Buku II!
