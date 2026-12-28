## What you fixed, and why it matters

**Root login over SSH.** `root` exists on every Linux box, so attackers already know half the login. Admins log in as themselves and use `sudo`, which also leaves a record of who did what.

**Password logins.** Anything that faces the internet gets password-guessing traffic within minutes. Keys can't be guessed. Turning passwords off removes the whole class of attack.

**Drop-in files win.** The weak settings lived in `sshd_config.d/00-legacy.conf`, not in the main file. `sshd -T` shows the *effective* config, which is why it beats reading files one by one. A config change does nothing until the service reloads, and `sshd -t` catches typos before they cost you the server.

**Least privilege for sudo.** `NOPASSWD: ALL` turned the CI account into root. If CI's key ever leaked, so did the whole server. One exact command is all CI needed.

**File permissions.** A mode of `644` lets every user read the file. `640` with group `app` keeps it to the app. Secrets in world-readable files are one of the most common findings in real audits.

**Not breaking things.** Every fix was checked against what the business needs. Hardening that takes production down isn't counted as a win, here or at work.
