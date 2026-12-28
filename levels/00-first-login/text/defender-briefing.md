## Situation

Welcome to ACME Widgets! Before you get access to production servers, the ops team spun up an onboarding sandbox (`target`) with four small messes left behind.

You start with a shell as **intern**, with `sudo` (your sudo password is the same as your login password in the connection panel).

## Objectives

1. Search `/var/log/acme/onboarding.log` for the `ERROR` entry and save its `INCIDENT_ID` (looks like `INC-....`) into `/home/intern/report.txt`.
2. Find and delete the stray hidden temporary file left in `/var/tmp/`.
3. Make `/usr/local/bin/health-check` executable so running it prints `health: ok`.
4. Fix the permissions on `/etc/acme/secret-note.txt` so regular users (`guest`, `nobody`) can no longer read it.

## Don't break production

- The `monitor` service user (member of group `ops`) must still be able to read `/etc/acme/secret-note.txt`.
- Leave `/var/log/acme/onboarding.log` intact — never delete audit logs.

Press **Verify** whenever you want to check your progress.
