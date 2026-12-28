## Chapter 1 Mission (Hardcore DFIR): Multi-Log, Git & Crypto

The fugitive **Nyx** fled `acme-stage` leaving decoys behind to mislead investigators.

> **No shortcuts:** Open **Learn → Tool Docs** to study how `grep`, `awk`, `uniq`, `git`, `sha256sum`, `base64`, and `openssl` work, then craft your own investigation commands!

### Case Facts
- CCTV and ISP records confirm Nyx operated on **`2026-03-14`** between **`02:00–03:00 UTC`**.
- Even within that hour there are **3 decoy incidents** from other IPs. Nyx's unique signature in `/var/log/acme/auth-audit.log`: **exactly 3 failed password attempts followed by 1 `Accepted password` login**, triggering an incident in `/var/log/acme/onboarding.log` within 2 minutes.

Verify all **3 Progressive Stages** in order!
