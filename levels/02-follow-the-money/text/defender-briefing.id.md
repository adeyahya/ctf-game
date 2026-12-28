## Misi Bab 3 (Finale): Audit & Segel Jejak Keuangan (Nyx · GhostShell)

Det. Maya sudah memiliki akses `clerk` pada server snapshot keuanganmu! Masuk sebagai `analyst` (`sudo` tersedia) dan selesaikan dua tugas ini sebelum mereka merampungkan surat penangkapan:

1. **Audit Kerusakan (`/home/analyst/findings.json`):**
   Query `/var/lib/ledger/transactions.db` dan `/var/log/ledger/wire-api.jsonl` untuk mengidentifikasi data smurfing-mu (transaksi `completed` < \$10.000, minimal 5x ke `shell_company` pada `2026-03-12`..`2026-03-15`), lalu tulis JSON valid ke `/home/analyst/findings.json`:
   ```json
   {
     "account": "ACC-XXXX",
     "total_usd": 65420,
     "operator_ip": "198.51.100.XX"
   }
   ```
2. **Kunci Seluruh Barang Bukti (`640`):**
   Ubah izin `/var/lib/ledger/transactions.db`, `/var/log/ledger/wire-api.jsonl`, dan `/var/backups/nyx-identity.enc` menjadi `640` (`root:audit`) agar akun `clerk` tidak bisa membaca satu pun file tersebut, **sementara** user `auditor` (grup `audit`) tetap dapat memverifikasi database & log wire.

Klik **Verifikasi Server** setelah selesai!
