## Misi Buku II · Bab 1: Bedah Paket Jaringan (Det. Maya Chen)

Penangkapan Nyx di Buku I mengungkap sindikat lebih besar: **Vespera**, yang dipimpin arsitek teknis berjuluk **Marrow**. Sensor tap perbatasan merekam 950+ paket trafik mentah ke `/var/capture/border-tap.pcap`.

> **Mode Belajar Mandiri:** Buka tab **Belajar → Panduan Tools → `tshark & tcpdump`** untuk mempelajari cara memfilter DNS, HTTP, dan mengekstrak field PCAP sebelum menyusun perintahmu sendiri!

### Fakta Kasus
- Di dalam `/var/capture/border-tap.pcap` terdapat ratusan paket rutin, **2 domain DNS pengecoh**, dan **10 permintaan HTTP Basic Auth pengecoh** dari host lain.
- Beacon Vespera diam-diam menyelundupkan data menggunakan kueri **DNS tipe `TXT`** berformat `<nomor_urut>.<potongan_hex>.<domain>.net` secara acak urutan dari satu host internal (`10.44.1.x`).
- Host internal yang sama juga mengirim satu permintaan HTTP cleartext `POST /api/v1/relay`.

Verifikasi **3 Tahap Bukti** secara berurutan di bar terminal!
