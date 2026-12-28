## System Assets — Meridian Offshore Ledger (`target`)

This server processes automated hourly settlement syncs for **Meridian Holdings**. It was deployed overnight with legacy settings left behind.

### Hosts & Network
- `target` — Production ledger server on isolated `lab` network (SSH on port `22`).
- `workstation` — Isolated analysis/attack box on the same `lab` network (ships offline tools: `nmap`, `hydra`, `sshpass`, `nc`, `python3`, `jq`, and `/usr/share/wordlists/common.txt`).
- `jump` — ProxyJump bastion on `127.0.0.1:2201` (forwards strictly to the active role's entry host).

### Accounts & Production Dependencies
- `admin` (group: `sudo`) — Server administrator. Once password auth is off, `admin` MUST have a public key in `/home/admin/.ssh/authorized_keys`.
- `deploy` — Automated payout CI user. Logs in via SSH key and runs `sudo -n /usr/local/bin/restart-app` after every settlement cycle.
- `app` (group: `app`, shell: `nologin`) — Ledger service user that reads `DB_PASSWORD` from `/etc/blueroom/secrets.env`.

### Critical Paths
- `/etc/ssh/sshd_config` & `/etc/ssh/sshd_config.d/00-legacy.conf` — OpenSSH configuration.
- `/etc/sudoers.d/deploy` — Sudo privileges for the CI account.
- `/usr/local/bin/restart-app` — Payout service restart helper.
- `/etc/blueroom/secrets.env` — Database & API credentials (`root:app`).
