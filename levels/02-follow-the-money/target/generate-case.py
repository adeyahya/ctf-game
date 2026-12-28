#!/usr/bin/env python3
"""Hardcore Boss-Fight Financial Crime Generator for Chapter 3 (Follow the Money).

Generates a fresh, randomized, large-scale 4-table relational DFIR dataset on every boot:
- /var/lib/ledger/transactions.db:
  - 4 tables: customers, accounts, fx_rates (USD=1.00, EUR=1.10, GBP=1.25), transfers (amount_cents + currency!)
  - 80 accounts + 2,500+ transfers!
  - 4 clever Red Herrings:
    A) Smurfs < $10,000 USD in Mar 12-15, but into a CHARITY (not shell_company)
    B) Smurfs < $10,000 USD into a shell_company, but in FEBRUARY (outside Mar 12-15)
    C) THE FX TRAP: sends 6 transfers of 9,200-9,600 EUR into a shell_company in Mar 12-15!
       Looks < 10,000 without FX conversion, but 9,200 EUR * 1.10 = $10,120 USD (>= $10,000)!
    D) Culprit also has reversed/pending transfers so `status='completed'` is mandatory!
  - TRUE CULPRIT: 6-7 mixed-currency (USD/EUR/GBP) completed transfers strictly < $10,000 USD
    into Hop-1 shell_company (`shell_hop1`), which then forwards the consolidated amount
    to Hop-2 shell_company (`shell_hop2`) on 2026-03-15!
- /var/log/ledger/wire-api.jsonl (1,200+ lines):
  - 25+ decoys for shell_hop1 and shell_hop2 (rejected/pending/wrong channel/aml_flag:true)
  - 1 true settled offshore_settlement swift_proxy wire from `shell_hop2` with `network.operator_ip_b64`!
- /var/backups/nyx-identity.enc:
  - Encrypted AES-256-CBC (PBKDF2, base64) with 3-part key `<CULPRIT_ACCT>:<HOP2_SHELL_ACCT>:<OPERATOR_IP>`!
"""

import base64
import json
import os
import random
import secrets
import sqlite3
import subprocess
from datetime import datetime, timedelta

RUN_DIR = "/run/blueroom"
os.makedirs(RUN_DIR, exist_ok=True)
os.chmod(RUN_DIR, 0o700)

rng = random.SystemRandom()

DB_PATH = "/var/lib/ledger/transactions.db"
JSONL_PATH = "/var/log/ledger/wire-api.jsonl"
ENC_PATH = "/var/backups/nyx-identity.enc"
README_PATH = "/var/lib/ledger/README.txt"

if os.path.exists(DB_PATH):
    os.remove(DB_PATH)

conn = sqlite3.connect(DB_PATH)
cur = conn.cursor()

cur.executescript(
    """
    CREATE TABLE customers (
        customer_id TEXT PRIMARY KEY,
        full_name   TEXT NOT NULL,
        risk_tier   TEXT NOT NULL, -- low | medium | high
        nationality TEXT NOT NULL
    );
    CREATE TABLE accounts (
        account_id   TEXT PRIMARY KEY,
        customer_id  TEXT NOT NULL,
        account_type TEXT NOT NULL, -- retail | corporate | charity | shell_company
        country      TEXT NOT NULL,
        opened_at    TEXT NOT NULL,
        FOREIGN KEY (customer_id) REFERENCES customers(customer_id)
    );
    CREATE TABLE fx_rates (
        currency TEXT PRIMARY KEY,
        usd_rate REAL NOT NULL -- multiply native currency by usd_rate to get exact USD
    );
    CREATE TABLE transfers (
        tx_id        TEXT PRIMARY KEY,
        from_account TEXT NOT NULL,
        to_account   TEXT NOT NULL,
        amount_cents INTEGER NOT NULL,
        currency     TEXT NOT NULL, -- USD | EUR | GBP
        status       TEXT NOT NULL, -- completed | pending | reversed
        memo         TEXT NOT NULL,
        ts           TEXT NOT NULL,
        FOREIGN KEY (from_account) REFERENCES accounts(account_id),
        FOREIGN KEY (to_account)   REFERENCES accounts(account_id),
        FOREIGN KEY (currency)     REFERENCES fx_rates(currency)
    );
    """
)

cur.executemany(
    "INSERT INTO fx_rates VALUES (?, ?)",
    [("USD", 1.00), ("EUR", 1.10), ("GBP", 1.25)],
)
FX = {"USD": 1.00, "EUR": 1.10, "GBP": 1.25}

used_acc = set()
def gen_acc():
    while True:
        aid = f"ACC-{rng.randint(1100, 9899)}"
        if aid not in used_acc:
            used_acc.add(aid)
            return aid

first_names = ["Elena", "Marcus", "Sora", "Dario", "Nadia", "Henrik", "Tariq", "Lina", "Jonas", "Priya", "Bram", "Klara", "Viktor", "Maren"]
last_names = ["Voss", "Kovac", "Tanaka", "Reyes", "Lindqvist", "Bauer", "Haddad", "Novak", "Sato", "Keller", "Sorensen", "Mendez", "Petrov", "Weber"]
countries = ["DE", "SG", "NL", "CH", "UK", "JP", "CA", "AT", "HR", "NO"]

customers = []
accounts = []

# 6 shell companies (Hop-1, Hop-2, and 4 decoys)
shell_names = [
    "Kestrel Maritime Ltd",
    "Vespera Holdings SA",
    "Aurelia Freight LLC",
    "Boreal Shipping Corp",
    "Caspian Trade Trust",
    "Halcyon Charter Group",
]
shell_ids = []
for i, sname in enumerate(shell_names):
    cid = f"CUST-SH{i+1:02d}"
    aid = gen_acc()
    shell_ids.append(aid)
    customers.append((cid, sname, "high", rng.choice(["VG", "PA", "CY", "KY"])))
    accounts.append((aid, cid, "shell_company", rng.choice(["VG", "PA", "CY", "KY"]), "2025-11-04"))

# 3 charities
charity_ids = []
for i, cname in enumerate(["Nordic Sea Relief", "Open Science Endowment", "Alpine Civic Trust"]):
    cid = f"CUST-CH{i+1:02d}"
    aid = gen_acc()
    charity_ids.append(aid)
    customers.append((cid, cname, "low", "CH"))
    accounts.append((aid, cid, "charity", "CH", "2021-04-12"))

# 71 normal retail/corporate accounts
normal_ids = []
acct_owner = {}
for i in range(71):
    cid = f"CUST-{i+101:04d}"
    aid = gen_acc()
    normal_ids.append(aid)
    atype = "corporate" if i % 3 == 0 else "retail"
    owner = f"{rng.choice(first_names)} {rng.choice(last_names)}" + (" GmbH" if atype == "corporate" else "")
    nat = rng.choice(countries)
    customers.append((cid, owner, rng.choice(["low", "medium"]), nat))
    accounts.append((aid, cid, atype, nat, f"2024-{rng.randint(1,12):02d}-{rng.randint(1,28):02d}"))
    acct_owner[aid] = owner

cur.executemany("INSERT INTO customers VALUES (?, ?, ?, ?)", customers)
cur.executemany("INSERT INTO accounts VALUES (?, ?, ?, ?, ?)", accounts)

culprit_acct = normal_ids[0]
decoy_charity = normal_ids[1]   # Red Herring A: < $10k USD in Mar 12-15, to CHARITY
decoy_feb = normal_ids[2]       # Red Herring B: < $10k USD to shell_company, in FEBRUARY
decoy_fx_trap = normal_ids[3]   # Red Herring C: 9,200-9,600 EUR to shell_company in Mar 12-15 (= $10,120-$10,560 USD!)
safe_pool = normal_ids[4:]

shell_hop1 = shell_ids[0]
shell_hop2 = shell_ids[1]
decoy_shells = shell_ids[2:]

tx_seq = 20000
def next_tx():
    global tx_seq
    tx_seq += 1
    return f"TX-{tx_seq}"

rows = []
memos = [
    "invoice settlement", "cloud hosting renewal", "consulting retainer",
    "freight customs fee", "hardware procurement", "payroll batch",
    "quarterly audit fee", "office lease", "supplier disbursement", "vendor clearing",
]
start_bg = datetime(2026, 2, 1, 0, 0, 0)

# 2,450 normal background transfers
for _ in range(2450):
    ts = start_bg + timedelta(seconds=rng.randint(0, 46 * 86400))
    frm = rng.choice(safe_pool)
    to = rng.choice(safe_pool)
    if frm == to:
        to = safe_pool[(safe_pool.index(frm) + 1) % len(safe_pool)]
    curr = rng.choices(["USD", "EUR", "GBP"], weights=[60, 25, 15])[0]
    amt_cents = rng.randint(2, 220) * 10000  # clean multiples of $100
    st = rng.choices(["completed", "pending", "reversed"], weights=[88, 7, 5])[0]
    rows.append((next_tx(), frm, to, amt_cents, curr, st, rng.choice(memos), ts.strftime("%Y-%m-%dT%H:%M:%SZ")))

# Red Herring A: 6 completed USD transfers < $10k in Mar 12-15 to CHARITY
for i in range(6):
    ts = datetime(2026, 3, 12, 9, 0, 0) + timedelta(hours=i * 9)
    rows.append((next_tx(), decoy_charity, charity_ids[0], rng.randint(91, 98) * 10000, "USD", "completed", "grant disbursement", ts.strftime("%Y-%m-%dT%H:%M:%SZ")))

# Red Herring B: 6 completed USD transfers < $10k to shell_company in FEBRUARY
for i in range(6):
    ts = datetime(2026, 2, 18, 7, 0, 0) + timedelta(hours=i * 8)
    rows.append((next_tx(), decoy_feb, decoy_shells[0], rng.randint(91, 98) * 10000, "USD", "completed", "vessel charter", ts.strftime("%Y-%m-%dT%H:%M:%SZ")))

# Red Herring C (THE FX TRAP!): 6 completed EUR transfers of 9,200-9,600 EUR to shell_company in Mar 12-15!
# Looks < 10,000 if you ignore currency, BUT in USD it's $10,120 - $10,560 (>= $10,000)!
for i in range(6):
    ts = datetime(2026, 3, 12, 14, 0, 0) + timedelta(hours=i * 10)
    rows.append((next_tx(), decoy_fx_trap, decoy_shells[1], rng.randint(92, 96) * 10000, "EUR", "completed", "port customs advance", ts.strftime("%Y-%m-%dT%H:%M:%SZ")))

# Red Herring D: reversed & pending transfers from culprit_acct so status='completed' is required!
rows.append((next_tx(), culprit_acct, shell_hop1, 940000, "USD", "reversed", "retry declined", "2026-03-13T04:12:00Z"))
rows.append((next_tx(), culprit_acct, shell_hop1, 800000, "EUR", "pending", "compliance hold", "2026-03-14T19:45:00Z"))

# TRUE CULPRIT: 6 or 7 mixed-currency (USD/EUR/GBP) completed transfers STRICTLY < $10,000 USD
# All amounts chosen so amount_cents * FX[curr] / 100 is an EXACT integer USD strictly between $8,800 and $9,900!
smurf_choices = [
    ("USD", 920000),  # $9,200
    ("USD", 970000),  # $9,700
    ("USD", 950000),  # $9,500
    ("EUR", 820000),  # 8,200 EUR * 1.10 = $9,020
    ("EUR", 860000),  # 8,600 EUR * 1.10 = $9,460
    ("EUR", 880000),  # 8,800 EUR * 1.10 = $9,680
    ("GBP", 720000),  # 7,200 GBP * 1.25 = $9,000
    ("GBP", 760000),  # 7,600 GBP * 1.25 = $9,500
    ("GBP", 780000),  # 7,800 GBP * 1.25 = $9,750
]
smurf_count = rng.choice([6, 7])
chosen_smurfs = [rng.choice(smurf_choices) for _ in range(smurf_count)]
# Guarantee at least one EUR and one GBP so FX conversion is genuinely tested!
chosen_smurfs[0] = ("EUR", rng.choice([820000, 860000, 880000]))
chosen_smurfs[1] = ("GBP", rng.choice([720000, 760000, 780000]))

total_smurf_usd = 0
for i, (curr, cents) in enumerate(chosen_smurfs):
    usd_exact = int(round(cents * FX[curr] / 100))
    total_smurf_usd += usd_exact
    ts = datetime(2026, 3, 12, 3, 15, 0) + timedelta(hours=i * 10 + rng.randint(0, 3), minutes=rng.randint(1, 55))
    rows.append((next_tx(), culprit_acct, shell_hop1, cents, curr, "completed", f"logistics batch #{i+1}", ts.strftime("%Y-%m-%dT%H:%M:%SZ")))

# 2-HOP CONSOLIDATION: shell_hop1 forwards total_smurf_usd to shell_hop2 on 2026-03-15!
rows.append((
    next_tx(),
    shell_hop1,
    shell_hop2,
    total_smurf_usd * 100,
    "USD",
    "completed",
    "inter-entity liquidity sweep",
    "2026-03-15T01:40:00Z",
))
# Also add a smaller decoy transfer from shell_hop1 to a decoy shell so amount/timing correlation helps
rows.append((
    next_tx(),
    shell_hop1,
    decoy_shells[2],
    1450000,
    "USD",
    "reversed",
    "cancelled sweep",
    "2026-03-15T00:55:00Z",
))

rng.shuffle(rows)
cur.executemany("INSERT INTO transfers VALUES (?, ?, ?, ?, ?, ?, ?, ?)", rows)
cur.execute("CREATE INDEX idx_transfers_from ON transfers(from_account);")
cur.execute("CREATE INDEX idx_transfers_to ON transfers(to_account);")
cur.execute("CREATE INDEX idx_transfers_ts ON transfers(ts);")
conn.commit()
conn.close()

# 2. Generate 1,220+ nested JSONL wire logs
true_ip = f"198.51.100.{rng.randint(25, 225)}"
true_wire_id = f"WIRE-{rng.randint(7000, 9899)}"
wire_events = []

def rand_ip():
    return f"{rng.choice(['203.0.113', '192.0.2', '198.51.100'])}.{rng.randint(10, 240)}"

def b64(s: str) -> str:
    return base64.b64encode(s.encode("utf-8")).decode("ascii")

event_types = ["domestic_wire", "fx_conversion", "compliance_ping", "offshore_settlement", "batch_reconcile"]
jurisdictions = ["Cayman", "Cyprus", "BVI", "Singapore", "Switzerland", "Luxembourg"]
channels = ["sepa_core", "swift_proxy", "fedwire", "internal_clearing"]

for _ in range(1190):
    ts = datetime(2026, 3, 1, 0, 0, 0) + timedelta(seconds=rng.randint(0, 16 * 86400))
    ev = rng.choice(event_types)
    st = rng.choices(["settled", "rejected", "pending"], weights=[55, 30, 15])[0]
    frm = rng.choice(safe_pool + decoy_shells)
    wire_events.append((
        ts,
        {
            "ts": ts.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "tx_id": f"WIRE-{rng.randint(1000, 6999)}",
            "event": ev,
            "status": st,
            "routing": {
                "from_account": frm,
                "to_jurisdiction": rng.choice(jurisdictions),
                "channel": rng.choice(channels),
            },
            "network": {
                "operator_ip_b64": b64(rand_ip()),
                "tls_fp": f"sha256:{secrets.token_hex(6)}",
            },
            "compliance": {
                "amount_usd": rng.randint(1200, 95000),
                "aml_flag": st == "rejected",
            },
        },
    ))

# 15 decoys on shell_hop1 (so players who forget 2-hop laundering hit dead ends!)
for i in range(15):
    ts = datetime(2026, 3, 14, 2, 0, 0) + timedelta(hours=i)
    wire_events.append((
        ts,
        {
            "ts": ts.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "tx_id": f"WIRE-{rng.randint(4000, 6999)}",
            "event": "offshore_settlement",
            "status": rng.choice(["rejected", "pending"]),
            "routing": {"from_account": shell_hop1, "to_jurisdiction": "Cayman", "channel": "swift_proxy"},
            "network": {"operator_ip_b64": b64(rand_ip()), "tls_fp": f"sha256:{secrets.token_hex(6)}"},
            "compliance": {"amount_usd": total_smurf_usd, "aml_flag": True},
        },
    ))

# 14 decoys on shell_hop2 (wrong status, wrong channel, or aml_flag=true)
for i in range(14):
    ts = datetime(2026, 3, 15, 0, rng.randint(5, 55), rng.randint(1, 55))
    dip = rand_ip()
    while dip == true_ip:
        dip = rand_ip()
    if i < 6:
        st, ch, flag = "rejected", "swift_proxy", True
    elif i < 10:
        st, ch, flag = "pending", "swift_proxy", False
    elif i < 12:
        st, ch, flag = "settled", "sepa_core", False
    else:
        st, ch, flag = "settled", "swift_proxy", True
    wire_events.append((
        ts,
        {
            "ts": ts.strftime("%Y-%m-%dT%H:%M:%SZ"),
            "tx_id": f"WIRE-{rng.randint(4000, 6999)}",
            "event": "offshore_settlement",
            "status": st,
            "routing": {"from_account": shell_hop2, "to_jurisdiction": "Cayman", "channel": ch},
            "network": {"operator_ip_b64": b64(dip), "tls_fp": f"sha256:{secrets.token_hex(6)}"},
            "compliance": {"amount_usd": total_smurf_usd, "aml_flag": flag},
        },
    ))

# TRUE SETTLED OFFSHORE WIRE from shell_hop2 (swift_proxy, settled, aml_flag=false)!
true_ts = datetime(2026, 3, 15, 2, rng.randint(15, 50), rng.randint(10, 55))
wire_events.append((
    true_ts,
    {
        "ts": true_ts.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "tx_id": true_wire_id,
        "event": "offshore_settlement",
        "status": "settled",
        "routing": {
            "from_account": shell_hop2,
            "to_jurisdiction": "Cayman",
            "channel": "swift_proxy",
        },
        "network": {
            "operator_ip_b64": b64(true_ip),
            "tls_fp": f"sha256:{secrets.token_hex(6)}",
        },
        "compliance": {
            "amount_usd": total_smurf_usd,
            "aml_flag": False,
        },
    },
))

wire_events.sort(key=lambda x: x[0])
with open(JSONL_PATH, "w", encoding="utf-8") as f:
    for _, obj in wire_events:
        f.write(json.dumps(obj, separators=(",", ":")) + "\n")

# 3. Encrypted Nyx Identity Dossier (/var/backups/nyx-identity.enc) with 3-part key!
passport_no = f"PASS-HR-{secrets.token_hex(3).upper()}"
identity_text = (
    "=== HELIOS OFFSHORE BENEFICIARY DOSSIER (TOP SECRET) ===\n"
    f"ALIAS=Nyx\n"
    f"LEGAL_NAME={acct_owner[culprit_acct]}\n"
    f"PASSPORT_NUMBER={passport_no}\n"
    f"SOURCE_ACCOUNT={culprit_acct}\n"
    f"HOP1_SHELL={shell_hop1}\n"
    f"HOP2_CONDUIT={shell_hop2}\n"
    f"CONSOLIDATED_USD={total_smurf_usd}\n"
    f"OPERATOR_EXIT_IP={true_ip}\n"
    "STATUS=ARREST WARRANT AUTHORIZED\n"
)
enc_passphrase = f"{culprit_acct}:{shell_hop2}:{true_ip}"
proc = subprocess.run(
    ["openssl", "enc", "-aes-256-cbc", "-pbkdf2", "-base64", "-pass", f"pass:{enc_passphrase}"],
    input=identity_text.encode("utf-8"),
    capture_output=True,
    check=True,
)
with open(ENC_PATH, "wb") as f:
    f.write(proc.stdout)

with open(README_PATH, "w", encoding="utf-8") as f:
    f.write(
        "HELIOS SETTLEMENT SNAPSHOT NOTES\n"
        "--------------------------------\n"
        "1. SQLite Ledger : /var/lib/ledger/transactions.db\n"
        "   Note          : transfers.amount_cents is in minor currency units; join fx_rates for USD!\n"
        "2. Wire API Logs : /var/log/ledger/wire-api.jsonl (1,200+ nested JSONL lines)\n"
        "3. KYC Archive   : /var/backups/nyx-identity.enc\n"
        "   Cipher        : OpenSSL AES-256-CBC (-pbkdf2 -base64)\n"
        "   Key Format    : <CULPRIT_SOURCE_ACCOUNT>:<HOP2_SHELL_ACCOUNT>:<OPERATOR_IP>\n"
    )

for p in (DB_PATH, JSONL_PATH, ENC_PATH, README_PATH):
    subprocess.run(["chown", "root:audit", p], check=True)
    os.chmod(p, 0o644)

# 4. Ground-truth answers (collected and deleted by Go orchestrator)
with open(f"{RUN_DIR}/stage1.ans", "w", encoding="utf-8") as f:
    f.write(culprit_acct + "\n")
with open(f"{RUN_DIR}/stage2.ans", "w", encoding="utf-8") as f:
    f.write(str(total_smurf_usd) + "\n")
with open(f"{RUN_DIR}/stage3.ans", "w", encoding="utf-8") as f:
    f.write(true_ip + "\n")
with open(f"{RUN_DIR}/stage4.ans", "w", encoding="utf-8") as f:
    f.write(passport_no + "\n")
