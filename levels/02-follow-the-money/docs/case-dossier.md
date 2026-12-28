# Helios Clearing Architecture Notes

Inspect the live files on the server to discover exact columns and JSON keys:
- **SQLite Ledger:** `/var/lib/ledger/transactions.db` (inspect with `sqlite3 <db> ".schema"`)
- **Wire API Audit Log:** `/var/log/ledger/wire-api.jsonl` (inspect 1 sample line with `head -n 1 <file> | jq .`)
- **Snapshot README & Archive:** `/var/lib/ledger/README.txt` and `/var/backups/nyx-identity.enc`

> Open **Learn → Tool Docs** for general reference on multi-table SQL joins, `jq` nested filtering with `@base64d`, and OpenSSL decryption.
