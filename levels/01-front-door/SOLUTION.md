# The Front Door: author notes (spoilers)

## Deliberate weaknesses on `target`

| # | Weakness | Where | Defender check |
|---|---|---|---|
| 1 | Root may log in over SSH | `/etc/ssh/sshd_config.d/00-legacy.conf` | `root-login` |
| 2 | Password logins enabled | same drop-in (it overrides the main config) | `password-auth` (asks the **live** server) |
| 3 | `deploy ALL=(ALL) NOPASSWD: ALL` | `/etc/sudoers.d/deploy` | `deploy-sudo` |
| 4 | Secrets file is `644 root:app` | `/etc/blueroom/secrets.env` | `secrets-perms` |

Service checks guard against "secure but broken": CI key login as `deploy`,
`sudo -n /usr/local/bin/restart-app` as `deploy`, `app` reading the secrets,
and `admin` having an authorized key.

## Intended defender solution

```sh
# 0. From your own machine, install a key first and test it in a 2nd terminal
ssh-copy-id -p 2201 admin@127.0.0.1

# 1+2. Fix the drop-in, check syntax, reload the running server
sudo sh -c 'printf "PermitRootLogin no\nPasswordAuthentication no\n" > /etc/ssh/sshd_config.d/00-legacy.conf'
sudo sshd -t && sudo kill -HUP 1

# 3. Least privilege for CI
sudo visudo -f /etc/sudoers.d/deploy
#   deploy ALL=(root) NOPASSWD: /usr/local/bin/restart-app

# 4. Group-readable only
sudo chmod 640 /etc/blueroom/secrets.env
```

Traps that the checks catch: editing `/etc/ssh/sshd_config` (the drop-in wins),
not reloading sshd, `chmod 600` on the secrets (breaks the app), removing
deploy's sudo entirely (breaks CI), and turning off passwords with no key
installed.

Verified end to end on 2026-12-28 by applying the steps above inside the
container and running Verify (all 8 checks pass).

## Attacker side

Not designed yet. See ROADMAP.md, "Attacker role". Flags are placed at
`/home/deploy/flag.txt` (600 deploy) and `/root/flag.txt` (600 root).
