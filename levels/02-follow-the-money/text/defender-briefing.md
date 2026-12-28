## Chapter 3 Mission (Finale): Audit & Seal the Ledger (Nyx · GhostShell)

Investigators hold a `clerk` shell on your settlement snapshot. Log in as `analyst` (`sudo` enabled) and finish both objectives without breaking the `auditor` service:

1. **Write `/home/analyst/findings.json`:** Query `/var/lib/ledger/transactions.db` and `/var/log/ledger/wire-api.jsonl` to record your exposed structuring `account`, exact integer `total_usd`, and settled offshore `operator_ip`.
2. **Seal All 3 Evidence Files (`640`):** Tighten `/var/lib/ledger/transactions.db`, `/var/log/ledger/wire-api.jsonl`, and `/var/backups/nyx-identity.enc` to `640` (`root:audit`) so `clerk` is locked out while `auditor` (group `audit`) still works.

Click **Verify Server** when done!
