## Misi Buku II · Bab 3: Eradikasi Total (Marrow / Tim IR)

Masuk sebagai `responder` (`sudo` tersedia) dan bersihkan seluruh jejak persistence **tanpa mematikan layanan metrik resmi (`9100`) atau merusak sertifikat sah**:

1. Hentikan proses liar `telemetry-sync.py` (pastikan port tingginya tertutup).
2. Hapus cron persistence `/etc/cron.d/sys-telemetry-sync` dan skrip `/usr/local/lib/.sys-cache/telemetry-sync.py`.
3. Hapus baris `marrow-backdoor-key` dari `/home/metrics/.ssh/authorized_keys` (biarkan kunci `ops-monitor@vespera.local` tetap ada!).
4. Uji semua `node-*.crt` di `/etc/ssl/vespera/` memakai `openssl verify -CAfile /etc/ssl/vespera/ca.crt`, lalu hapus **4 sertifikat palsu** yang gagal verifikasi (biarkan `ca.crt` dan **1 sertifikat valid** tetap utuh!).

Klik **Verifikasi Server** setelah selesai!
