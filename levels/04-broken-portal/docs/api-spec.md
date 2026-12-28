# Vespera Portal API Notes

- **Base URL (from workstation):** `http://target:8090`
- **Discovery endpoint:** `GET /api/docs` and `GET /api/health`
- **Live Config (on target):** `/etc/portal/security.conf` (owner `root:portal`, live-reloaded on every request)

> Open **Learn → Tool Docs → `JWT & REST API`** for general JWT structure, `curl` Bearer header syntax, and Python `hmac` signing concepts.
