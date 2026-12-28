# Blue Room

A hands-on security training game. Every level is a real Linux server running in
Docker. The web UI gives you the briefing, and you use real tools (SSH, sudo, config
files, logs) to complete it. Each level can be played from two sides:

- **Defender:** harden the server. Verify passes only when the weaknesses are closed
  **and** the server still does its job. Shutting things off doesn't count.
- **Attacker:** start on your own workstation in the lab and capture the flags.
  Flags are random for every start.

## Run it

You need Go 1.22+, Node 20+, and Docker.

```sh
make run              # builds React UI + Go binary and serves http://127.0.0.1:8080
make dev              # runs Go API (:8080) + Vite HMR (:5173) together in one terminal
```

Open the UI, pick a level and a role, and press **Start**. The first start of a level
builds its images, which takes a minute or two. After that a start takes a few seconds.
Connect with the SSH command and password shown in the panel.

Controls:
- **Reset:** rebuild the instance from scratch, with new passwords and flags.
- **Stop:** remove the instance's containers.
- `make clean-levels`: remove every Blue Room container, even after a crash.

## Levels

| Level | Defender | Attacker |
|---|---|---|
| 0 · First Login & Logs: shell navigation, logs, dotfiles & permissions | Ready | Ready |
| 1 · The Front Door: SSH and sudo hardening | Ready | Ready |

## How a level is built

```
levels/01-front-door/
  level.yaml        # roles, checks, flags, credentials
  compose.yaml      # the containers (target, workstation)
  target/           # the vulnerable server image
  workstation/      # the attacker's starting box
  text/             # briefings, hints, debriefs (markdown)
  SOLUTION.md       # author notes, spoilers
```

- **Defender checks** are shell snippets run inside a container. Exit code 0 means pass.
  - `kind: security`: is it locked down?
  - `kind: service`: does it still work?
- **Flags** are written into containers on every start, with a fresh `BR{…}` value each time.
- **Credentials** listed in `level.yaml` get new random passwords on every start.
  `show_to` decides which role sees which login.

## Project layout

```
cmd/blueroom/      entry point
internal/level/    level.yaml schema and loader
internal/runtime/  docker compose wrapper
internal/game/     rules: start, verify, flags, hints, progress (Room > Player > Instance)
internal/web/      JSON API
webui/src/         React + TypeScript UI (styles/tokens.css holds every design value)
```

## Before committing

```sh
make check   # gofmt, go vet, go test, design-token check
```

## Safety

- The UI and jump-host SSH ports bind to `127.0.0.1` only.
- Containers run unprivileged with memory, CPU and process limits.
- The `lab` network is `internal: true` (no internet or LAN egress). Players connect via a locked-down `jump` container (`ssh -J`) with no shell and `PermitOpen` restricted to the active role's entry service.

What's next, and what's waiting on a handoff: [ROADMAP.md](ROADMAP.md).
