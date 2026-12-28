## Misi Bab 3 (Bos Akhir): Pencucian Uang Multi-Kurs & 2-Hop (Det. Maya Chen)

Snapshot server **Helios Clearing** berisi **2.500+ transfer lintas 4 tabel SQLite**, **1.200+ baris log JSONL bertingkat**, dan **arsip paspor terenkripsi**.

> **Zero Spoiler Mode:** Tidak ada perintah jawaban siap-salin di Panduan Tools. Pelajari konsep `sqlite3` (`JOIN`, `GROUP BY`, `HAVING`, `CAST`), `jq` (`select`, `@base64d`), dan `openssl` di tab **Belajar → Panduan Tools**, lalu eksplorasi sendiri skema aslinya di terminal!

### Aturan Pencucian Dana Nyx (Dari Brankas Bab 2)
1. **Tahap 1 & 2 (SQL Multi-Kurs):**
   - Pelaku memecah minimal **5 transaksi `completed`** dengan nilai **ketat di bawah \$10.000 USD** (setelah mengonversi `amount_cents` menggunakan tabel `fx_rates`!) ke rekening bertipe `shell_company` pada **`2026-03-12` s.d. `2026-03-15`**.
   - **Waspadai 4 pengecoh:** donasi ke `charity`, smurfing bulan Februari, transaksi `reversed`/`pending`, serta **jebakan kurs EUR→USD** (~9.400 EUR yang sebenarnya > \$10.000 USD!).
2. **Tahap 3 (Alur 2-Hop & 1.200+ JSONL):**
   - Perusahaan cangkang Hop-1 menyapu seluruh dana konsolidasi ke **perusahaan cangkang Hop-2** pada `2026-03-15`.
   - Dari 1.200+ log `/var/log/ledger/wire-api.jsonl`, lacak wire `offshore_settlement` milik **Hop-2** yang `status == "settled"`, `routing.channel == "swift_proxy"`, dan `compliance.aml_flag == false`, lalu dekode IP-nya (`@base64d`).
3. **Tahap 4 (Dekripsi Kunci 3-Bagian):**
   - Cek `/var/lib/ledger/README.txt` dan dekripsi `/var/backups/nyx-identity.enc` untuk membongkar nomor paspor asli Nyx!
