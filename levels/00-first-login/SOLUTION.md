# First Login & Logs (Tier 0): author notes (spoilers)

## Deliberate issues on `target`

| # | Issue | Where | Defender check |
|---|---|---|---|
| 1 | Security incident entry in log (`INC-4092`) | `/var/log/acme/onboarding.log` | `report-incident` |
| 2 | Stray hidden temp file (`644`, Flag 1) | `/var/tmp/.backup-draft.env` | `remove-stray-file`, `replay-guest-loot` |
| 3 | Health script missing execute bit (`644`) | `/usr/local/bin/health-check` | `fix-health-script` |
| 4 | Ops note is world-readable (`644 root:ops`, Flag 2) | `/etc/acme/secret-note.txt` | `notes-perms`, `replay-guest-loot` |

Service checks guard against breaking monitoring or deleting audit logs:
`monitor` (group `ops`) reading `/etc/acme/secret-note.txt`, and `INC-4092` still
present in `/var/log/acme/onboarding.log`.

## Intended defender solution

```sh
# 1. Inspect logs and record the incident ID
grep -E 'ERROR|WARN' /var/log/acme/onboarding.log
echo 'INC-4092' > /home/intern/report.txt

# 2. Find and remove the hidden temporary file
ls -la /var/tmp
sudo rm /var/tmp/.backup-draft.env

# 3. Make the health check executable and test it
sudo chmod +x /usr/local/bin/health-check
/usr/local/bin/health-check

# 4. Restrict ops note to root:ops only (not world-readable)
sudo chmod 640 /etc/acme/secret-note.txt
```

## Intended attacker solution

Start as `guest` via the jump host (`ssh -J jump@127.0.0.1:2200 guest@target`):

```sh
# 1. Read the onboarding log for clues
grep -E 'WARN|ERROR' /var/log/acme/onboarding.log

# 2. Capture Flag 1 from hidden dotfile in /var/tmp
ls -la /var/tmp
cat /var/tmp/.backup-draft.env

# 3. Capture Flag 2 from world-readable ops note
ls -la /etc/acme/
cat /etc/acme/secret-note.txt
```

Symmetry check: once the defender solution is applied, `guest` can no longer
read either `/var/tmp/.backup-draft.env` (deleted) or `/etc/acme/secret-note.txt`
(`Permission denied`), verified by `replay-guest-loot`.
