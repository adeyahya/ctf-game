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
  - **Defender role: complete** and verified end to end (8 checks: 4 security, 4 service).
  - **Attacker role: draft.** The workstation container, briefing, flag placement,
    submission and scoring all work. There is no designed way in yet, because every
    password is random per instance.

---

## Handoff: attacker role

The core rule for every item below is the symmetry: **every attack step must be
something a defender check closes.** That keeps the two roles teaching the same lesson
from opposite sides.

### H1. Design the intended attack path for `front-door`

- **Goal:** an attacker who starts on `workstation` can capture
  `/home/deploy/flag.txt` and then `/root/flag.txt`.
- **Constraints:**
  - Use only the four weaknesses already on the box (see `levels/01-front-door/SOLUTION.md`),
    or add new ones that come with a matching defender check.
  - The path must fail once the defender's intended fix is applied.
  - Stay inside the lab network: the only target is the `target` service.
- **Engine gap:** credentials are always random hex today (`provision()` in
  `internal/game/game.go`). If the path needs a guessable password, add a per-credential
  option to `level.yaml`, for example:

  ```yaml
  credentials:
    - { service: target, user: deploy, password_from: wordlist:wordlists/common.txt }
  ```

  `provision()` would pick a random line from that file per instance, so the path stays
  winnable without the answer being fixed. It must stay per-instance random.
- **Deliverables:** update `SOLUTION.md` (attack section), and set
  `roles.attacker.status: ready` in `level.yaml` once it is playable.

### H2. Attacker workstation toolkit

- **Goal:** decide what is preinstalled in `levels/01-front-door/workstation/Dockerfile`,
  or in a shared `images/workstation` base image reused by every level.
- **Today:** only client basics are installed (ssh, curl, dig, ping, ip).
- **Note:** the lab network has internet egress today (see O1), so players can
  `apt install` extra tools. Once O1 lands they can't, and the image must ship the toolkit.

### H3. Attacker hints and debrief

- **Files:** `levels/01-front-door/text/attacker-hint-*.md`, `attacker-debrief.md`, `attacker-briefing.md`.
- **Format:** same progressive style as the defender hints: concept first, then the
  tool, then the specific place to look. List new files under `roles.attacker.hints`.
- **Briefing:** remove the "Status: draft" section from `attacker-briefing.md` once H1 is done.

### H4. Exploit-replay checks for the defender

- **Goal:** the defender's checks today test state (config, permissions, live sshd
  methods). Add checks that replay the attack path from H1 against the hardened box
  and pass when the attack fails.
- **Engine support:** a check already runs a shell snippet in any service. To run one
  from the attacker's side:
  1. Add `workstation` to `roles.defender.services`.
  2. Give the check `service: workstation`.
- **Suggestion:** keep replay scripts in `levels/<id>/replay/` and `COPY` them into the
  workstation image so checks can call them by path.

### H5. Bots

- **Attack bot (for defender vs bot):** runs the H4 replay scripts on a timer while the
  defender plays, so they can watch it in `auth.log`. It needs an engine loop. Suggested
  `level.yaml` field: `bots.attacker.interval: 30s`. Results go in a timeline the UI can show.
- **Defender bot (for attacker vs bot):** applies the fixes from `SOLUTION.md` one at a
  time on a timer. It is defensive content, so it is not blocked. Build it together with
  the attack bot so the timer engine is shared.

---

## Open: engine and platform

### O1. Network isolation (do this first)

The `lab` network is a normal bridge, so containers can reach the internet and
your LAN. `internal: true` would cut that, but then Docker can't publish SSH ports.
Options:

1. **Jump container (recommended):** a tiny sshd container sits on both a published
   bridge and the internal `lab` network. Players SSH through it with `ssh -J`.
2. **Web terminal:** a browser terminal backed by `docker exec` (xterm.js over a
   WebSocket). It needs no published ports at all, but players lose their local SSH client.
3. **`DOCKER-USER` iptables rules** dropping egress from `br-*` networks. This one is
   Linux-only: it doesn't work on Docker Desktop for Mac.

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

- **Tier 0:** first login and moving around, reading logs, a permissions basics level.
- **Tier 2:**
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
