## What you practiced

**Reading logs before guessing.** `/var/log/acme/onboarding.log` told the whole story in 20 lines: the stray draft in `/var/tmp`, the non-executable script, the suspicious probe (`INC-4092`), and the world-readable note. On real servers, logs are almost always the fastest way to see what went wrong.

**Hidden dotfiles.** Filenames starting with `.` are hidden from plain `ls`, which is why defenders and incident responders habitually run `ls -la`. Temporary drafts in `/tmp` and `/var/tmp` are a classic source of accidental secret leaks.

**Execute vs. read permissions.** Scripts need the `x` bit (`chmod +x`) to run directly. Sensitive files shared with a service group need `640` — not `644` (leaks to everyone) and not `600` (breaks the service).

You're ready to try the **Attacker** side of this sandbox, or move up to **Tier 1 · The Front Door**!
