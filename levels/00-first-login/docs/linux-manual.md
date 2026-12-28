# Linux Forensics, Git History & OpenSSL Manual

## 1. Filtering Timestamped Logs
```sh
grep '2026-03-14T02:' /var/log/acme/onboarding.log | grep -E 'ERROR|INC-'
```

## 2. Inspecting Deleted Secrets in Git History
Removing a file with `git rm` only hides it from the latest commit (`HEAD`) — the full contents remain permanently inside `.git/objects`:
```sh
cd /opt/acme-staging
git log --stat          # overview of added/deleted files per commit
git log -p              # full diff patches across all commits
```

## 3. Hidden Dotfiles & OpenSSL Decryption
```sh
ls -la /var/tmp
openssl enc -d -aes-256-cbc -pbkdf2 -base64 \
  -in /var/tmp/.backup-draft.env.enc \
  -pass pass:<PASSPHRASE>
```

## 4. Permission Hardening (Defender)
```sh
sudo chmod 640 /etc/acme/secret-note.txt
sudo chmod +x /usr/local/bin/health-check
```
