# Live Host Triage & PKI Notes

- **Network listeners:** inspect with `ss -tln`
- **Running processes:** inspect with `ps aux`
- **Cron persistence:** inspect `/etc/cron.d/`
- **PKI store:** `/etc/ssl/vespera/` (`ca.crt` + `node-01.crt`..`node-05.crt`)

> Open **Learn → Tool Docs → `ss, ps, cron & openssl x509`** for general incident response and X.509 certificate verification documentation.
