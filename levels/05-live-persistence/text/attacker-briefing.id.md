## Misi Buku II · Bab 3 (Penutup): Live Incident Response & PKI (Det. Maya Chen)

Kamu akhirnya tiba di server inti **Marrow** dengan shell triage `irteam`. Di dalam mesin ini sedang berjalan proses beacon aktif di memori, mekanisme persistence `/etc/cron.d/`, dan 5 sertifikat X.509 di `/etc/ssl/vespera/` (4 di antaranya palsu!).

> **Zero Spoiler:** Buka **Belajar → Panduan Tools → `ss, ps, cron & openssl x509`** untuk mempelajari cara mengaudit port aktif, persistence cron, verifikasi rantai CA X.509, dan interaksi TCP `nc`!

### Alur Investigasi 4 Tahap
1. **Tahap 1 (`ss` / `ps`):** Temukan port TCP tinggi (`41500–48500`) milik beacon aktif di `127.0.0.1` (abaikan port `9100`).
2. **Tahap 2 (`/etc/cron.d/`):** Lacak cron persistence yang menjaga beacon tetap hidup dan baca `IMPLANT_ID` di skrip tersembunyinya.
3. **Tahap 3 (X.509 PKI):** Verifikasi 5 sertifikat di `/etc/ssl/vespera/` terhadap `ca.crt` untuk menyingkirkan 4 sertifikat palsu, lalu ekstrak `DNS:` Subject Alternative Name (SAN) dari satu-satunya sertifikat sah.
4. **Tahap 4 (`nc` Live Handshake):** Hubungkan ke port beacon aktif memakai `nc`, kirim `<IMPLANT_ID>:<SAN_DOMAIN>`, dan ambil `TAKEDOWN_KEY` untuk menuntaskan Buku II!
