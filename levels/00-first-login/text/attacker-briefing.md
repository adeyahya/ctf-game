## Situation

You have a low-privilege **guest** shell on ACME Widgets' onboarding sandbox (`target`). You have no `sudo` access, but the team left useful clues in the logs and forgot to clean up or lock down two files.

Connect using the SSH command and password in the connection panel.

## Objectives

Find and submit two flags (`BR{...}`) hidden on the server:

- **Hidden draft flag** (`100 pts`) — left behind in a temporary directory.
- **Ops note flag** (`150 pts`) — readable due to loose file permissions.

Paste each flag into the form on the right to score.
