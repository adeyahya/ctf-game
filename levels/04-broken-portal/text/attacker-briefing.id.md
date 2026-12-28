## Misi Buku II · Bab 2: Audit Keamanan Web & API (Det. Maya Chen)

Trafik HTTP di Bab 1 membawa kita ke portal logistik internal Vespera di **`http://target:8090`**. Kamu beroperasi dari workstation dengan akun kurir hasil penyitaan (`username: courier`, `password: vespera-courier-2026`).

> **Zero Spoiler:** Buka **Belajar → Panduan Tools → `JWT & REST API`** untuk memahami anatomi JWT (`header.payload.signature`), HMAC-SHA256, dan pola audit IDOR sebelum membuat skripmu sendiri!

### Alur Audit 3 Tahap
1. **Tahap 1 (OWASP API1 — IDOR):** Login ke `/api/login` untuk mendapat Bearer JWT, lalu uji apakah endpoint `/api/shipments/<id>` (ID `1000..1064`) memverifikasi kepemilikan objek — temukan `dispatch_ref` kiriman milik `marrow`.
2. **Tahap 2 (OWASP API2 — Diagnostik Bocor & Kunci JWT Lemah):** Terbuka setelah Tahap 1. Pelajari mengapa kunci HMAC singkat yang ada di kamus (`/usr/share/wordlists/portal-keys.txt`) langsung runtuh terhadap verifikasi hash offline.
3. **Tahap 3 (Korelasi API Berhalaman):** Terbuka setelah Tahap 2. Telusuri seluruh 5 halaman `/api/auditor/audit-log` dan korelasikan kedua temuan sebelumnya!
