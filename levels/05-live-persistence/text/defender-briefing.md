## Book II · Ch. 3 Mission: Full Host Eradication (Marrow / IR)

Log in as `responder` (`sudo` available) and eradicate all persistence without breaking `metrics-exporter` (port `9100`) or the valid CA-signed cert:
1. Terminate `telemetry-sync.py`
2. Delete `/etc/cron.d/sys-telemetry-sync` and `/usr/local/lib/.sys-cache/telemetry-sync.py`
3. Remove `marrow-backdoor-key` from `/home/metrics/.ssh/authorized_keys` (keep `ops-monitor@vespera.local`)
4. Remove the 4 forged certs failing `openssl verify -CAfile /etc/ssl/vespera/ca.crt` while keeping `ca.crt` and the 1 valid cert!
