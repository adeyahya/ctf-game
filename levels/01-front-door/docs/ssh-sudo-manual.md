# Security Reference: Path Normalization, SSH Hygiene & Sudo Environment

## 1. Why Path Normalization Order Matters (CWE-22 / CVE-2021-41773)
A classic web server vulnerability occurs when path-traversal checks run **before** URL percent-decoding:
1. Input contains URL-encoded dots (`%2e` = `.`).
2. Pre-decode validation checks for literal `..` and sees none.
3. URL decoding turns `.%2e` into `..`, allowing traversal outside the intended document root.

**Defensive fix:** Always decode first, canonicalize with `realpath`, and verify the resolved path still starts with the allowed root directory. In this lab, set `ALLOW_LEGACY_NORMALIZE=no` in `/etc/blueroom/httpd.conf`.

## 2. SSH Key Hygiene & Hardening
- Never leave private key backups readable by other accounts (mode must be `600`, or delete `.bak` copies entirely).
- Verify effective OpenSSH settings with `sudo sshd -T | grep -E 'permitrootlogin|passwordauthentication'`.
- Test config before reloading: `sudo sshd -t && sudo kill -HUP 1`.

## 3. Sudo Environment Sanitization (`env_reset` vs `env_keep`)
By default, `sudo` resets environment variables so privileged scripts only load trusted system libraries. Adding `Defaults env_keep += "PYTHONPATH"` breaks this boundary for Python scripts, because Python inspects `PYTHONPATH` before appending application library directories.
