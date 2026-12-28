## Situation

ACME Widgets put their app server online in a hurry. An outside review flagged it, and you're the admin who has to fix it before the end of the day.

You have a shell on the server as **admin**, with sudo. Your sudo password is the same as your login password shown in the connection panel.

## Objectives

1. Nobody can log in as **root** over SSH.
2. The SSH server accepts **keys only**, no passwords.
3. The **deploy** user (used by CI) can run only the one command it needs as root: `/usr/local/bin/restart-app`.
4. The app's secrets in `/etc/blueroom/secrets.env` are readable by the **app** user and nobody else.

## Don't break production

The checks also make sure the server still works:

- CI logs in as `deploy` with its key and runs `sudo /usr/local/bin/restart-app`.
- The `app` user reads `/etc/blueroom/secrets.env`.
- **You** can still log in. Once passwords are off, a password won't get you in any more.

Keep your current SSH session open while you work. If you lock yourself out, press **Reset** to get a fresh server.

Press **Verify** whenever you want a report. You can verify as often as you like.
