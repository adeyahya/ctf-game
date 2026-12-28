#!/usr/bin/env python3
"""Procedural generator for Book II Chapter 2 (The Broken Portal)."""

import json
import os
import random
import secrets
import sqlite3
import subprocess

RUN_DIR = "/run/blueroom"
os.makedirs(RUN_DIR, exist_ok=True)
os.chmod(RUN_DIR, 0o700)

rng = random.SystemRandom()

with open("/usr/local/lib/portal/portal-keys.txt", "r", encoding="utf-8") as f:
    words = [line.strip() for line in f if line.strip()]

jwt_secret = rng.choice(words)
courier_pw = "vespera-courier-2026"
dispatch_ref = f"DSP-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
clearance_code = f"CLR-{secrets.token_hex(3).upper()}"
cluster_node = f"NODE-VSP-{secrets.token_hex(2).upper()}"

courier_sid = rng.randint(1040, 1055)
marrow_sid = rng.randint(1005, 1035)

# Write vulnerable /etc/portal/security.conf (readable by root:portal, initially 644)
conf_path = "/etc/portal/security.conf"
with open(conf_path, "w", encoding="utf-8") as f:
    f.write(
        "# Vespera Portal Security Configuration (reloaded live on every HTTP request)\n"
        "ENFORCE_OWNER_CHECK=no\n"
        "ENABLE_DEBUG_STATUS=yes\n"
        f"JWT_SECRET={jwt_secret}\n"
    )
subprocess.run(["chown", "root:portal", conf_path], check=True)
os.chmod(conf_path, 0o644)

# Build /var/lib/portal/portal.db
db_path = "/var/lib/portal/portal.db"
if os.path.exists(db_path):
    os.remove(db_path)

conn = sqlite3.connect(db_path)
cur = conn.cursor()
cur.executescript(
    """
    CREATE TABLE users (
        username TEXT PRIMARY KEY,
        password TEXT NOT NULL,
        role TEXT NOT NULL,
        own_shipment_id INTEGER NOT NULL
    );
    CREATE TABLE shipments (
        id INTEGER PRIMARY KEY,
        owner TEXT NOT NULL,
        destination TEXT NOT NULL,
        status TEXT NOT NULL,
        dispatch_ref TEXT NOT NULL,
        notes TEXT NOT NULL
    );
    CREATE TABLE clearance_records (
        record_id TEXT PRIMARY KEY,
        owner TEXT NOT NULL,
        clearance_code TEXT NOT NULL,
        active INTEGER NOT NULL
    );
    CREATE TABLE audit_events (
        seq INTEGER PRIMARY KEY,
        ts TEXT NOT NULL,
        actor TEXT NOT NULL,
        dispatch_ref TEXT NOT NULL,
        clearance_code TEXT NOT NULL,
        cluster_node TEXT NOT NULL,
        action TEXT NOT NULL
    );
    """
)

cur.execute("INSERT INTO users VALUES (?, ?, ?, ?)", ("courier", courier_pw, "courier", courier_sid))
cur.execute("INSERT INTO users VALUES (?, ?, ?, ?)", ("marrow", secrets.token_hex(12), "auditor", marrow_sid))

# Populate 65 shipments across 1000..1064
dests = ["Rotterdam", "Hamburg", "Singapore", "Limassol", "Antwerp", "Zurich"]
owners = ["logistics-a", "logistics-b", "freight-03", "freight-07", "broker-09"]
for sid in range(1000, 1065):
    if sid == courier_sid:
        cur.execute("INSERT INTO shipments VALUES (?, ?, ?, ?, ?, ?)",
                    (sid, "courier", "Rotterdam", "in_transit", f"DSP-{secrets.token_hex(2).upper()}-0001", "Standard parcel"))
    elif sid == marrow_sid:
        cur.execute("INSERT INTO shipments VALUES (?, ?, ?, ?, ?, ?)",
                    (sid, "marrow", "Cayman Vault", "priority_hold", dispatch_ref,
                     "VIP Marrow consignment — cross-check clearance in /api/auditor/records!"))
    else:
        cur.execute("INSERT INTO shipments VALUES (?, ?, ?, ?, ?, ?)",
                    (sid, rng.choice(owners), rng.choice(dests), "delivered",
                     f"DSP-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}", "Routine freight"))

# Populate 12 clearance records (11 decoys + 1 active belonging to marrow)
recs = []
for i in range(11):
    recs.append((f"REC-{100+i}", rng.choice(owners), f"CLR-{secrets.token_hex(3).upper()}", rng.choice([0, 1])))
recs.append(("REC-999", "marrow", clearance_code, 1))
rng.shuffle(recs)
cur.executemany("INSERT INTO clearance_records VALUES (?, ?, ?, ?)", recs)

# Populate 100 paginated audit_events (5 pages x 20) — 1 exact row matches BOTH dispatch_ref AND clearance_code!
events = []
for i in range(99):
    dref = dispatch_ref if i < 4 else f"DSP-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
    ccode = clearance_code if 4 <= i < 8 else f"CLR-{secrets.token_hex(3).upper()}"
    events.append((
        f"2026-03-16T0{rng.randint(1,8)}:{rng.randint(10,55):02d}:00Z",
        rng.choice(["marrow", "svc-sync", "auditor-bot"]),
        dref,
        ccode,
        f"NODE-VSP-{secrets.token_hex(2).upper()}",
        rng.choice(["sync_check", "route_dry_run", "policy_probe"]),
    ))
events.append((
    "2026-03-16T04:22:18Z",
    "marrow",
    dispatch_ref,
    clearance_code,
    cluster_node,
    "DEPLOY_PERSISTENT_IMPLANT_AND_PKI",
))
rng.shuffle(events)
for seq, ev in enumerate(events, start=1):
    cur.execute("INSERT INTO audit_events VALUES (?, ?, ?, ?, ?, ?, ?)", (seq, *ev))

conn.commit()
conn.close()
subprocess.run(["chown", "root:portal", db_path], check=True)
os.chmod(db_path, 0o640)

# Save courier creds for Defender verify script & Attacker workstation handoff
with open("/opt/blueroom/portal-meta.json", "w", encoding="utf-8") as f:
    json.dump({
        "courier_user": "courier",
        "courier_password": courier_pw,
        "courier_sid": courier_sid,
        "marrow_sid": marrow_sid,
        "weak_secret": jwt_secret,
    }, f)
os.chmod("/opt/blueroom/portal-meta.json", 0o600)

# Write ground-truth answers (wiped right after Go reads them)
with open(f"{RUN_DIR}/stage1.ans", "w", encoding="utf-8") as f:
    f.write(dispatch_ref + "\n")
with open(f"{RUN_DIR}/stage2.ans", "w", encoding="utf-8") as f:
    f.write(clearance_code + "\n")
with open(f"{RUN_DIR}/stage3.ans", "w", encoding="utf-8") as f:
    f.write(cluster_node + "\n")
# Also expose courier login in a public login-hint endpoint? Even better: put courier creds in /api/docs or a deterministic per-boot file on workstation!
with open("/var/lib/portal/courier-login.txt", "w", encoding="utf-8") as f:
    f.write(f"username=courier\npassword={courier_pw}\n")
os.chmod("/var/lib/portal/courier-login.txt", 0o644)
