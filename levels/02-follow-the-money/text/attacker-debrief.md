## Exfiltration Complete (Red Team)

Without root or exploits, a low-privilege `clerk` shell was enough to pull both secrets using `jq` and `sqlite3` because the settlement database and wire logs were left world-readable (`644`).

Switch to the **Defender (FIU)** tab to investigate the laundering ring properly and lock down both evidence files so an insider can never loot them!
