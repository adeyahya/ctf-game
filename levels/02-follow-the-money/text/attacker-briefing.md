## Chapter 3 Mission (Final Boss): Multi-Currency & 2-Hop Laundering

The **Helios Clearing** snapshot contains **2,500+ transfers across 4 SQLite tables**, **1,200+ nested JSONL wire events**, and an **encrypted passport archive**.

> **Zero Spoiler Mode:** Use **Learn → Tool Docs** to study generic `sqlite3`, `jq`, and `openssl` concepts, then inspect the real schema yourself in the terminal!

### Laundering Pattern (from Chapter 2 Vault)
1. **Stages 1 & 2 (FX-Converted SQL):** >=5 `completed` transfers strictly under **\$10,000 USD** (converting `amount_cents` via `fx_rates`!) into a `shell_company` during `2026-03-12`..`2026-03-15`. Eliminate all 4 decoys (including the EUR→USD FX trap!).
2. **Stage 3 (2-Hop Sweep + 1,200+ JSONL):** Follow the consolidated sweep from Hop-1 to the **Hop-2 shell company**, then isolate its settled `swift_proxy` wire (`aml_flag == false`) in `/var/log/ledger/wire-api.jsonl` and decode `network.operator_ip_b64`.
3. **Stage 4 (3-Part Key Decryption):** Read `/var/lib/ledger/README.txt` and decrypt `/var/backups/nyx-identity.enc` to reveal Nyx's true passport number.
