## What got you in, and how to close it

You captured both flags. Every step in this chain maps directly to a defender check on the other side of this level:

**Password logins over SSH.** `target` left `PasswordAuthentication yes` inside `/etc/ssh/sshd_config.d/00-legacy.conf`. Because `deploy` had a common password, an automated wordlist check turned a known username into a shell in seconds. Switching SSH to keys only closes this door completely.

**Overly broad sudo rules.** Once inside as `deploy`, `sudo -l` revealed `deploy ALL=(ALL) NOPASSWD: ALL` in `/etc/sudoers.d/deploy`. CI only needed to run `/usr/local/bin/restart-app`, so giving it `ALL` turned a compromised deploy account into instant `root`.

**Defense in depth.** While on the box, `deploy` could also read `/etc/blueroom/secrets.env` (mode `644`) and `/etc/ssh/sshd_config.d/00-legacy.conf` still had `PermitRootLogin yes`. Switch to the **Defender** tab to lock down every weakness you just exploited without breaking CI or the app.
