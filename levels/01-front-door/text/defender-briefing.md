## Chapter 2 Mission: Seal the Burner Box (Nyx · GhostShell)

Cyber-hunters traced Chapter 1 to this offshore burner server. Log in as `admin` (has `sudo`) and close every weakness without breaking your cover services:

1. **Patch HTTP Path Normalization:** Set `ALLOW_LEGACY_NORMALIZE=no` in `/etc/blueroom/httpd.conf` while keeping port `8080 /health` returning `200 OK`.
2. **Remove Exposed Key Backup:** Delete `/home/deploy/.ssh/id_ed25519.bak`.
3. **Harden OpenSSH:** Disable `PermitRootLogin` and `PasswordAuthentication` in `/etc/ssh/sshd_config.d/00-legacy.conf`, validate with `sudo sshd -t`, and reload with `sudo kill -HUP 1`.
4. **Sanitize Sudoers:** Remove `Defaults env_keep += "PYTHONPATH"` from `/etc/sudoers.d/deploy` while keeping `deploy`'s `NOPASSWD: /usr/local/bin/restart-app`.
5. **Lock App Secrets:** Set `/etc/blueroom/secrets.env` to `640` (`root:app`) so `app` can still read it while others cannot.

Click **Verify Server** when done!
