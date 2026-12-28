## Misi Buku II · Bab 2: Tambal Celah OWASP API (Marrow · GhostShell)

Akun `courier` sudah bocor ke detektif! Masuk sebagai `secops` (`sudo` tersedia) dan perbaiki seluruh celah di `/etc/portal/security.conf` (perubahan langsung aktif tanpa restart):

1. Set **`ENFORCE_OWNER_CHECK=yes`** untuk menutup celah IDOR.
2. Set **`ENABLE_DEBUG_STATUS=no`** untuk menonaktifkan `/api/status/debug`.
3. Ganti **`JWT_SECRET`** menjadi rahasia acak kuat minimal **32 karakter** (misal hasil `openssl rand -hex 24` atau `python3 -c 'import secrets; print(secrets.token_hex(24))'`).
4. Kunci izin **`/etc/portal/security.conf`** ke **`640`** (`root:portal`) agar layanan `portal` tetap bisa membacanya tapi user lain ditolak.

Pastikan `/api/health` dan login `courier` ke shipment miliknya sendiri tetap berjalan, lalu klik **Verifikasi Server**!
