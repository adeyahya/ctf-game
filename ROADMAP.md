# Roadmap

Status as of 2026-12-28. Items are grouped by who can pick them up.

- **Handoff** items were deliberately left out of this scaffold: attack-side
  content (the intended way in, exploit scripts, the attacker toolkit, bots
  that attack). They need a harness or a person working on offensive content
  for this sandbox. The engine already has the hooks they plug into.
- **Open** items are ordinary engineering and can be done anywhere.

## What exists now

- Go orchestrator: loads `levels/*/level.yaml`, starts levels through `docker compose`,
  gives every start fresh random passwords and flags, runs defender checks, scores flags,
  unlocks hints in order, saves progress to `data/state.json`.
- Web UI with role tabs, briefing, connection panel, Verify, flag form, hints and debrief.
  It is built on design tokens (`docs/design-tokens.md`) and checked by `scripts/check-tokens.sh`.
- Level `01-front-door`:
  - **Defender role: complete** and verified end to end (10 checks: 4 state security, 2 exploit-replay security, 4 service).
  - **Attacker role: complete** and verified end to end (per-instance wordlist password for `deploy`, preinstalled workstation toolkit, progressive hints, debrief, and symmetric attack chain).
- **Network isolation:** `lab` network runs with `internal: true` (no internet/LAN egress); players connect through a shared locked-down `images/jump` ProxyJump bastion (`ssh -J`) bound to `127.0.0.1` only.

---

## Handoff: attacker role

The core rule for every item below is the symmetry: **every attack step must be
something a defender check closes.** That keeps the two roles teaching the same lesson
from opposite sides.

### H1. Design the intended attack path for `front-door` *(Done)*

Implemented: `password_from: wordlist:wordlists/common.txt` in `level.yaml` and `provision()`, `01-front-door` attack path (`deploy` SSH password spray -> `sudo -l` -> `/root/flag.txt`), `SOLUTION.md`, and `roles.attacker.status: ready`.

### H2. Attacker workstation toolkit *(Done)*

Implemented in `levels/01-front-door/workstation/Dockerfile` with offline recon/attack tools (`nmap`, `hydra`, `sshpass`, `netcat-openbsd`, `python3`, `jq`, `file`, `wget`) and `/usr/share/wordlists/common.txt`.

### H3. Attacker hints and debrief *(Done)*

Implemented progressive hints (`attacker-hint-1..3.md`), `attacker-debrief.md`, and updated `attacker-briefing.md`.

### H4. Exploit-replay checks for the defender *(Done)*

Implemented `levels/01-front-door/replay/ssh-password-attack.sh` (run from `workstation`) and `replay/privesc-root-flag.sh` (run on `target`), wired into `roles.defender.checks` (`replay-ssh-attack` and `replay-privesc`).

### H5. Bots

- **Attack bot (for defender vs bot):** runs the H4 replay scripts on a timer while the
  defender plays, so they can watch it in `auth.log`. It needs an engine loop. Suggested
  `level.yaml` field: `bots.attacker.interval: 30s`. Results go in a timeline the UI can show.
- **Defender bot (for attacker vs bot):** applies the fixes from `SOLUTION.md` one at a
  time on a timer. It is defensive content, so it is not blocked. Build it together with
  the attack bot so the timer engine is shared.

---

## Open: engine and platform

### O1. Network isolation *(Done)*

Implemented with the shared `images/jump` ProxyJump bastion container (`ssh -J`), `lab` set to `internal: true`, `PermitTTY no`, `ForceCommand /usr/sbin/nologin`, and per-role `PermitOpen` (`BR_JUMP_PERMIT_OPEN`).

### O2. Runtime interface and tests

Put `runtime.Project` behind an interface so `internal/game` can be unit-tested with
a fake. Then cover:
- start-stop transitions
- flag scoring, including duplicates and completion
- hint ordering
- verify persisting completion

Keep one Docker-backed integration test behind a build tag that replays the
defender steps from `SOLUTION.md`.

### O3. More defender-first levels

Each new level is a folder. Suggested order:

- **Tier 0 *(Done)*:** `00-first-login` (Case #00 — *The Vanished Auditor*): shell navigation, `grep`, hidden dotfiles, permissions basics, Field Manual, and Learn primer.
- **Tier 2:**
  - `02-follow-the-money` *(Done)* (Case #02 — *Follow the Money*): money-laundering investigation using `sqlite3` (SQL structuring/smurfing queries) + `jq` (JSONL wire logs) + evidence permission lockdown.
  - a stray listening service: find it with `ss -tlnp` and bind it to localhost
  - firewall with `nftables` (needs `cap_add: [NET_ADMIN]`)
- **Tier 3 (incident response):**
  - find and remove persistence (cron, a systemd unit, an extra `authorized_keys` entry, a UID 0 user)
  - read `auth.log` to answer "what happened?" questions, using the flag form for answers
- **Tier 4 (web):**
  - nginx serving `.git` or `.env`
  - missing security headers
  - TLS setup

### O4. Many instances at once

The game allows one active instance because ports are fixed in each `compose.yaml`.
To lift that, have the orchestrator choose free ports and pass them in as
environment variables (`ports: ["127.0.0.1:${BR_SSH_PORT}:22"]`). Then key instances
by `(room, player, level)`. Needed for race mode.

### O5. Storage

Move `data/state.json` to SQLite once there is more than one player. The `Room`,
`Player` and `Instance` types in `internal/game/state.go` already match the tables.

### O6. Scoring

Apply a hint penalty (for example, each hint costs 10% of the role's points), plus an
optional time bonus. Show score totals in the sidebar.

### O7. `blueroom validate`

A subcommand for level authors. It loads a level, builds it, starts it, and checks
the expected result of each check: every security check must fail on the fresh box
and every service check must pass. That catches checks that pass vacuously.

## Open: multiplayer

1. **Co-op:** several players in one room share one instance. This needs auth (one invite
   code per room), the server listening beyond loopback, and a shared event feed in the
   UI over WebSockets.
2. **Race:** every player gets an identical instance (needs O4) and a shared scoreboard.
3. **Red vs blue:** one player defends while another attacks the same instance, live.
   This needs H1 to H4. Score the defender on service uptime and the attacker on flags,
   and rotate flags every round.
4. **Attack-defence tournament:** every team gets an identical server, defends its own
   and attacks the others.

For playing with friends over the internet, use Tailscale or WireGuard rather than
opening ports to the public.
