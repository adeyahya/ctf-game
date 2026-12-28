## Why keys beat passwords

SSH supports several login methods. **Passwords** can be guessed automatically with a wordlist as soon as an attacker knows a username. **SSH keys** use asymmetric cryptography — you keep the private key on your machine and put the public half in `~/.ssh/authorized_keys` on the server.

Before turning passwords off on a real server, always copy your key first and test logging in from a **second terminal** so you don't lock yourself out.

## The drop-in config trap

On modern Linux (Debian/Ubuntu), `/etc/ssh/sshd_config` starts with an `Include /etc/ssh/sshd_config.d/*.conf` line. In OpenSSH, **the first value read wins**.

That means if a drop-in file sets `PasswordAuthentication yes`, changing `/etc/ssh/sshd_config` lower down does **nothing**. Two commands save hours of guessing:

- `sudo sshd -T` prints the **effective** config `sshd` will actually use after resolving all includes.
- `sudo sshd -t` checks syntax before you reload. A typo will prevent `sshd` from restarting.

## Reloading the running daemon

Editing a file on disk never changes a running SSH server until it reloads. Inside a container where `sshd` is process 1, `sudo kill -HUP 1` asks it to re-read its configuration without dropping your current session.

Try toggling the files and clicking **Reload sshd** in the simulator above to see how first-match-wins and reload work together.
