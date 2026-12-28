#!/usr/bin/env python3
"""Hardcore Procedural DFIR Generator for Chapter 1 (The Breadcrumb).

Generates a fresh multi-artifact investigation on every start:
1. /var/log/acme/auth-audit.log (450+ lines): noisy brute-force IPs that never
   succeed, legitimate publickey logins, and EXACTLY ONE IP in 02:00-03:00 UTC
   with 3 Failed password attempts followed by 1 Accepted login.
2. /var/log/acme/onboarding.log (600+ lines): 6 decoy INC-XXXX incidents
   (including 3 decoys INSIDE 02:00-03:00 UTC from other IPs!) and 1 real
   Nyx INC-XXXX whose src=<real_ip> correlates with auth-audit.log.
3. /opt/acme-staging (Git repo): main branch is clean!
   - Branch `ops/emergency-wipe` has a deleted commit containing KEY_PART_1
     and DROP_SHA256_PREFIX.
   - Annotated tag `v0.9-handoff` contains KEY_PART_2_B64 (base64-encoded).
   - Full passphrase = `<KEY_PART_1>-<KEY_PART_2>`.
4. /var/tmp/.drop-<hex>.enc (5 hidden encrypted files, 4 decoys + 1 real):
   Only matching `sha256sum` against DROP_SHA256_PREFIX identifies the real file!
"""

import base64
import hashlib
import os
import random
import secrets
import shutil
import subprocess
from datetime import datetime, timedelta

RUN_DIR = "/run/blueroom"
os.makedirs(RUN_DIR, exist_ok=True)
os.chmod(RUN_DIR, 0o700)

rng = random.SystemRandom()

# Clean old hidden drops in /var/tmp
for fn in os.listdir("/var/tmp"):
    if fn.startswith(".") and fn.endswith(".enc"):
        try:
            os.remove(os.path.join("/var/tmp", fn))
        except OSError:
            pass

# 1. Dynamic ground-truth values
real_ip = f"198.51.100.{rng.randint(31, 219)}"
decoy_ips = []
while len(decoy_ips) < 8:
    cand = f"{rng.choice(['203.0.113', '192.0.2', '198.51.100'])}.{rng.randint(12, 240)}"
    if cand != real_ip and cand not in decoy_ips:
        decoy_ips.append(cand)

real_inc = f"INC-{rng.randint(4100, 8999)}"
decoy_incs = []
while len(decoy_incs) < 6:
    cand = f"INC-{rng.randint(1200, 9899)}"
    if cand != real_inc and cand not in decoy_incs:
        decoy_incs.append(cand)

part1_words = ["orion", "lyra", "draco", "cygnus", "vela", "perseus"]
part2_words = ["ember", "frost", "cipher", "shadow", "kestrel", "horizon"]
key_part1 = f"{rng.choice(part1_words)}{rng.randint(11, 99)}"
key_part2 = f"{rng.choice(part2_words)}{secrets.token_hex(2)}"
passphrase = f"{key_part1}-{key_part2}"
relay_id = f"RELAY-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"

# 2. Generate /var/log/acme/auth-audit.log (450+ lines)
base_ts = datetime(2026, 3, 14, 0, 0, 0)
auth_events = []

# Background noise: normal key logins + noisy botnets failing 5-9 times (never succeeding)
for i in range(380):
    ts = base_ts + timedelta(seconds=rng.randint(0, 12 * 3600))
    if rng.random() < 0.55:
        auth_events.append((ts, f"{ts.strftime('%Y-%m-%dT%H:%M:%SZ')} sshd: Accepted publickey for monitor from 10.20.0.{rng.randint(10,25)} port {rng.randint(32000,61000)}"))
    else:
        bot = rng.choice(decoy_ips[:4])
        auth_events.append((ts, f"{ts.strftime('%Y-%m-%dT%H:%M:%SZ')} sshd: Failed password for invalid user admin from {bot} port {rng.randint(32000,61000)}"))

# Decoy IP that fails 3 times and succeeds, BUT OUTSIDE 02:00-03:00 UTC (at 05:12 UTC)!
decoy_out_ip = decoy_ips[4]
for s in (10, 24, 39):
    ts = datetime(2026, 3, 14, 5, 12, s)
    auth_events.append((ts, f"{ts.strftime('%Y-%m-%dT%H:%M:%SZ')} sshd: Failed password for intern from {decoy_out_ip} port {rng.randint(40000,55000)}"))
ts_acc_out = datetime(2026, 3, 14, 5, 13, 2)
auth_events.append((ts_acc_out, f"{ts_acc_out.strftime('%Y-%m-%dT%H:%M:%SZ')} sshd: Accepted password for intern from {decoy_out_ip} port 44120"))

# Decoy IPs inside 02:00-03:00 UTC that ONLY fail (never accepted) or succeed on first try (0 fails)
for dip in decoy_ips[5:7]:
    for k in range(5):
        ts = datetime(2026, 3, 14, 2, rng.randint(1, 55), rng.randint(1, 55))
        auth_events.append((ts, f"{ts.strftime('%Y-%m-%dT%H:%M:%SZ')} sshd: Failed password for deploy from {dip} port {rng.randint(32000,61000)}"))
ts_clean = datetime(2026, 3, 14, 2, 7, 19)
auth_events.append((ts_clean, f"{ts_clean.strftime('%Y-%m-%dT%H:%M:%SZ')} sshd: Accepted publickey for backup from {decoy_ips[7]} port 51204"))

# REAL NYX LOGIN inside 02:00-03:00 UTC: exactly 3 Failed password -> 1 Accepted password!
nyx_min = rng.randint(14, 44)
for offset in (8, 21, 35):
    ts = datetime(2026, 3, 14, 2, nyx_min, offset)
    auth_events.append((ts, f"{ts.strftime('%Y-%m-%dT%H:%M:%SZ')} sshd: Failed password for intern from {real_ip} port {49100 + offset}"))
nyx_login_ts = datetime(2026, 3, 14, 2, nyx_min, 51)
auth_events.append((nyx_login_ts, f"{nyx_login_ts.strftime('%Y-%m-%dT%H:%M:%SZ')} sshd: Accepted password for intern from {real_ip} port 49188"))

auth_events.sort(key=lambda x: x[0])
auth_path = "/var/log/acme/auth-audit.log"
with open(auth_path, "w", encoding="utf-8") as f:
    for _, line in auth_events:
        f.write(line + "\n")
os.chmod(auth_path, 0o644)

# 3. Generate /var/log/acme/onboarding.log (600+ lines with 6 decoy INC-XXXX, 3 inside 02:00-03:00 UTC!)
ob_events = []
noise_tpl = [
    ("INFO", "systemd", "Started Acme staging telemetry heartbeat."),
    ("INFO", "cron", "Ran /usr/local/bin/rotate-cache (exit=0)."),
    ("INFO", "deployd", "Syncing static assets to /srv/staging (0 files changed)."),
    ("WARN", "nginx", "upstream timed out (110: Connection timed out) while reading response header"),
    ("INFO", "monitor", "Verified /etc/acme/secret-note.txt checksum OK."),
    ("INFO", "backup", "Skipped nightly snapshot: staging volume unchanged."),
    ("WARN", "auditd", "Read stat on /etc/passwd by uid=1001 (benign scanner)."),
]
for i in range(595):
    ts = base_ts + timedelta(seconds=rng.randint(0, 12 * 3600))
    lvl, svc, msg = rng.choice(noise_tpl)
    ob_events.append((ts, f"{ts.strftime('%Y-%m-%dT%H:%M:%SZ')} [{lvl}] {svc}: {msg}"))

# 3 decoy incidents OUTSIDE 02:00-03:00 UTC
for idx, hr in enumerate((0, 5, 9)):
    ts = datetime(2026, 3, 14, hr, rng.randint(10, 48), rng.randint(10, 55))
    ob_events.append((ts, f"{ts.strftime('%Y-%m-%dT%H:%M:%SZ')} [ERROR] security: {decoy_incs[idx]} src={decoy_ips[idx]} anomalous staging export alert."))

# 3 decoy incidents INSIDE 02:00-03:00 UTC (same hour window, WRONG src IP!)
for idx in range(3):
    ts = datetime(2026, 3, 14, 2, rng.randint(5, 54), rng.randint(10, 55))
    ob_events.append((ts, f"{ts.strftime('%Y-%m-%dT%H:%M:%SZ')} [ERROR] security: {decoy_incs[3 + idx]} src={decoy_ips[5 + idx]} staging probe detected on /opt/acme-staging."))

# 1 REAL Nyx incident within 2 minutes of nyx_login_ts AND matching src=<real_ip>!
real_inc_ts = nyx_login_ts + timedelta(seconds=rng.randint(35, 95))
ob_events.append((
    real_inc_ts,
    f"{real_inc_ts.strftime('%Y-%m-%dT%H:%M:%SZ')} [ERROR] security: {real_inc} src={real_ip} unauthorized git mirror export from /opt/acme-staging and encrypted drop written to /var/tmp."
))

ob_events.sort(key=lambda x: x[0])
log_path = "/var/log/acme/onboarding.log"
with open(log_path, "w", encoding="utf-8") as f:
    for _, line in ob_events:
        f.write(line + "\n")
os.chmod(log_path, 0o644)

# 4. Create 5 hidden encrypted drops in /var/tmp (4 decoys + 1 real!)
plaintext = (
    "=== NYX BURNER HANDOFF (CONFIDENTIAL) ===\n"
    f"BURNER_RELAY_ID={relay_id}\n"
    "NEXT_NODE=target (Chapter 2 Offshore Burner)\n"
    "OPSEC_MEMO=Legacy web asset proxy listens on a non-standard port; audit its path normalization and deploy SSH backups!\n"
)
real_enc = subprocess.run(
    ["openssl", "enc", "-aes-256-cbc", "-pbkdf2", "-base64", "-pass", f"pass:{passphrase}"],
    input=plaintext.encode("utf-8"),
    capture_output=True,
    check=True,
).stdout
real_sha_prefix = hashlib.sha256(real_enc).hexdigest()[:10]

drop_names = [f".drop-{secrets.token_hex(3)}.enc" for _ in range(5)]
real_idx = rng.randint(0, 4)
for idx, dn in enumerate(drop_names):
    p = os.path.join("/var/tmp", dn)
    if idx == real_idx:
        data = real_enc
    else:
        fake_txt = f"DECOY_NOISE={secrets.token_hex(48)}\nSTATUS=corrupted-chunk\n".encode("utf-8")
        data = subprocess.run(
            ["openssl", "enc", "-aes-256-cbc", "-pbkdf2", "-base64", "-pass", f"pass:{secrets.token_hex(8)}"],
            input=fake_txt,
            capture_output=True,
            check=True,
        ).stdout
    with open(p, "wb") as f:
        f.write(data)
    os.chmod(p, 0o644)

# 5. Build Git repo at /opt/acme-staging:
#    - `main` branch is completely clean!
#    - Side branch `ops/emergency-wipe` has deleted commit with KEY_PART_1 + DROP_SHA256_PREFIX
#    - Annotated tag `v0.9-handoff` holds base64-encoded KEY_PART_2
repo_dir = "/opt/acme-staging"
if os.path.exists(repo_dir):
    shutil.rmtree(repo_dir)
os.makedirs(repo_dir, exist_ok=True)

def git(*args, env_extra=None):
    env = os.environ.copy()
    env.update({
        "GIT_AUTHOR_NAME": "nyx-ops",
        "GIT_AUTHOR_EMAIL": "ops@acme-stage.local",
        "GIT_COMMITTER_NAME": "nyx-ops",
        "GIT_COMMITTER_EMAIL": "ops@acme-stage.local",
    })
    if env_extra:
        env.update(env_extra)
    subprocess.run(["git", *args], cwd=repo_dir, env=env, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

git("init", "-b", "main")
with open(f"{repo_dir}/README.md", "w", encoding="utf-8") as f:
    f.write("# Acme Staging Node\nProduction mirror decommissioned.\n")
git("add", "README.md")
git("commit", "-m", "initial staging scaffold", env_extra={"GIT_AUTHOR_DATE": "2026-03-12T18:10:00Z", "GIT_COMMITTER_DATE": "2026-03-12T18:10:00Z"})

with open(f"{repo_dir}/deploy.sh", "w", encoding="utf-8") as f:
    f.write("#!/bin/sh\necho 'Deploying staging build...'\n")
git("add", "deploy.sh")
git("commit", "-m", "add staging deploy script", env_extra={"GIT_AUTHOR_DATE": "2026-03-13T14:20:00Z", "GIT_COMMITTER_DATE": "2026-03-13T14:20:00Z"})

# Create side branch where Nyx panicked and removed secrets
git("checkout", "-b", "ops/emergency-wipe")
with open(f"{repo_dir}/wipe-state.env", "w", encoding="utf-8") as f:
    f.write(
        "# SPLIT PASSPHRASE RECORD (DO NOT PUSH)\n"
        f"KEY_PART_1={key_part1}\n"
        "# Part 2 moved to annotated git tag v0.9-handoff (base64 encoded)\n"
        "# Full archive passphrase format: <KEY_PART_1>-<KEY_PART_2>\n"
        f"DROP_SHA256_PREFIX={real_sha_prefix}\n"
        "CIPHER=openssl aes-256-cbc -pbkdf2 -base64\n"
    )
git("add", "wipe-state.env")
git("commit", "-m", "record split archive metadata", env_extra={"GIT_AUTHOR_DATE": "2026-03-14T02:16:00Z", "GIT_COMMITTER_DATE": "2026-03-14T02:16:00Z"})

git("rm", "wipe-state.env")
git("commit", "-m", "scrub wipe metadata", env_extra={"GIT_AUTHOR_DATE": "2026-03-14T02:17:30Z", "GIT_COMMITTER_DATE": "2026-03-14T02:17:30Z"})

# Annotated tag with base64-encoded Part 2
part2_b64 = base64.b64encode(key_part2.encode("utf-8")).decode("ascii")
git("tag", "-a", "v0.9-handoff", "-m", f"Staging archive seal\nKEY_PART_2_B64={part2_b64}\n")

# Switch back to clean main branch and add noise commits
git("checkout", "main")
with open(f"{repo_dir}/CHANGELOG.md", "w", encoding="utf-8") as f:
    f.write("- 2026-03-14: staging archived.\n")
git("add", "CHANGELOG.md")
git("commit", "-m", "update changelog", env_extra={"GIT_AUTHOR_DATE": "2026-03-14T02:25:00Z", "GIT_COMMITTER_DATE": "2026-03-14T02:25:00Z"})

subprocess.run(["git", "config", "--system", "--add", "safe.directory", repo_dir], check=True)
for root, dirs, files in os.walk(repo_dir):
    os.chmod(root, 0o755)
    for fn in files:
        os.chmod(os.path.join(root, fn), 0o644)

# 6. Write /etc/acme/secret-note.txt (world-readable 644 initially for Defender)
note_path = "/etc/acme/secret-note.txt"
with open(note_path, "w", encoding="utf-8") as f:
    f.write(
        f"MONITOR_TOKEN=mon-{secrets.token_hex(8)}\n"
        f"REAL_INCIDENT={real_inc}\n"
        "NOTE=Service user 'monitor' (group ops) reads this file on health checks.\n"
    )
subprocess.run(["chown", "root:ops", note_path], check=True)
os.chmod(note_path, 0o644)

# 7. Ground-truth answers (read and immediately wiped by Go orchestrator)
with open(f"{RUN_DIR}/stage1.ans", "w", encoding="utf-8") as f:
    f.write(real_inc + "\n")
with open(f"{RUN_DIR}/stage2.ans", "w", encoding="utf-8") as f:
    f.write(passphrase + "\n")
with open(f"{RUN_DIR}/stage3.ans", "w", encoding="utf-8") as f:
    f.write(relay_id + "\n")
