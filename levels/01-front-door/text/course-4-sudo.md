## Least privilege in `sudoers`

`sudo` lets a regular account run specific commands as `root`. A rule in `/etc/sudoers.d/` looks like:

```
user  HOST=(RUN_AS)  NOPASSWD: /exact/path/to/command
```

When someone in a hurry writes `deploy ALL=(ALL) NOPASSWD: ALL`, they just made the CI account equivalent to `root`. Always edit sudo rules with `sudo visudo -f /etc/sudoers.d/<file>` — `visudo` validates syntax before saving so a typo can't break `sudo` for everyone.

## The attacker's 4-step chain

On the Attacker side, you don't guess randomly — you follow a repeatable loop:

1. **Reconnaissance:** scan open ports and check what auth methods `target` advertises (`nmap`, `ssh -v`).
2. **Initial access:** exploit an exposed entry point (here, password login over SSH with a wordlist via `hydra`).
3. **Local enumeration:** once inside, inspect what your account can read or run (`sudo -l`, file permissions).
4. **Privilege escalation:** abuse a misconfiguration (like `NOPASSWD: ALL`) to reach `root`.

Toggle the defense switches in the diagram above to see how each defender fix breaks a specific link in the attack chain. When you're ready, pick **Defender** or **Attacker** and press **Start**!
