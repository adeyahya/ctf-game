Filter paket HTTP yang berasal dari IP terkompromi (`ip.src == <IP> and http.authorization`) dengan `tshark`, ambil bagian Base64 setelah kata `Basic `, lalu dekode memakai `base64 -d`.
