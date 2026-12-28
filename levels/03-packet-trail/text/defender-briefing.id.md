## Misi Buku II · Bab 1: Triage & Kunci Sensor Tap (Marrow · GhostShell)

Detektif memegang akses `scout` di sensor tap ini. Masuk sebagai `netops` (`sudo` tersedia) dan selesaikan langkah berikut:

1. **Audit PCAP ke `/home/netops/triage.json`:** Gunakan `tshark` pada `/var/capture/border-tap.pcap` untuk mengisi JSON valid:
   ```json
   {
     "compromised_ip": "10.44.1.XX",
     "rogue_domain": "ns-sync-xxxx.net",
     "beacon_token": "BEACON-XXXX-XXXX"
   }
   ```
2. **Sinkhole Domain Eksfiltrasi:** Tambahkan baris `0.0.0.0 <rogue_domain>` ke `/etc/hosts`.
3. **Kunci File PCAP (`640`):** Ubah izin `/var/capture/border-tap.pcap` menjadi `640` (`root:netmon`) agar `scout` diblokir sementara user `netmon` (grup `netmon`) tetap bisa membaca PCAP.

Klik **Verifikasi Server** setelah selesai!
