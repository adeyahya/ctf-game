## Catatan Buku II · Bab 1: Paket Terbongkar

Kamu baru saja mempraktikkan dua teknik inti **Network Forensics & Threat Hunting**:
- **DNS Tunneling / Exfiltration Detection:** Pelaku memecah rahasia menjadi potongan hex kecil di subdomain kueri DNS `TXT` agar lolos dari firewall HTTP biasa. `tshark -Y 'dns.qry.type == 16'` langsung memisahkan sinyal asli dari ratusan paket noise.
- **Bahaya HTTP Cleartext & Basic Auth:** Header `Authorization: Basic` hanyalah Base64 — siapa pun yang menyadap jaringan bisa langsung membaca password mentahnya tanpa enkripsi TLS!

Lanjut ke **Buku II · Bab 2 (Gerbang API Retak)** untuk mengaudit portal internal `portal:8090`!
