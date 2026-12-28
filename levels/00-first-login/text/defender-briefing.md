## Chapter 1 Mission: Scrub the Staging Trail (Nyx · GhostShell)

Cyber-hunters just traced your abandoned staging box. Log in as `intern` (has `sudo`, password shown in the terminal bar) and cover your tracks without breaking decoy services:

1. **Record your 02:xx UTC Incident ID:** Find your `INC-XXXX` code inside the `2026-03-14T02:` window of `/var/log/acme/onboarding.log` and write it to `/home/intern/report.txt`.
2. **Wipe the Encrypted Drop:** Remove the hidden `/var/tmp/.backup-draft.env.enc` archive.
3. **Restore Health-Check:** Make `/usr/local/bin/health-check` executable (`chmod +x`) and verify it prints `health: ok`.
4. **Seal Ops Notes:** Tighten `/etc/acme/secret-note.txt` so `guest`/`nobody` cannot read it, while `monitor` (group `ops`) still can (`640`).
5. **Leave the Log Intact:** Do not delete `/var/log/acme/onboarding.log`.

Click **Verify Server** when ready!
