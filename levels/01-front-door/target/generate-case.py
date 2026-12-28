#!/usr/bin/env python3
"""Hardcore Procedural Case Generator for Chapter 2 (The Burner Box).

Chained evidence across all 3 stages:
- Stage 1 (HTTP path-normalization audit): /etc/blueroom/build-meta.conf -> NODE_SERIAL
- Stage 2 (SSH pivot as deploy): /home/deploy/archives/escrow-batch.tar.gz (600 deploy:deploy)
  contains 40 decoy manifests + 1 matching NODE_SERIAL with Base64-encoded escrow_code_b64!
- Stage 3 (sudo PYTHONPATH boundary audit): /root/nyx-vault.json (600 root:root)
  contains 15 vault entries (14 expired/decoy + 1 active matching Stage 2's escrow_code) -> clearing_master_key
  + Chapter 3's multi-hop FX laundering rules!
"""

import base64
import io
import json
import os
import random
import secrets
import shutil
import subprocess
import tarfile

RUN_DIR = "/run/blueroom"
os.makedirs(RUN_DIR, exist_ok=True)
os.chmod(RUN_DIR, 0o700)

rng = random.SystemRandom()

node_serial = f"HW-{secrets.token_hex(2).upper()}-NYX"
escrow_code = f"ESCROW-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
vault_key = f"VAULT-{secrets.token_hex(3).upper()}-{secrets.token_hex(2).upper()}"

# 1. Stage 1 artifact (world-readable)
os.makedirs("/etc/blueroom", exist_ok=True)
with open("/etc/blueroom/build-meta.conf", "w", encoding="utf-8") as f:
    f.write(
        "# Burner Node Provisioning Metadata\n"
        f"NODE_SERIAL={node_serial}\n"
        "PROXY_ENGINE=Apache/2.4.49\n"
        "OPS_ACCOUNT=deploy\n"
        "ROTATION_LOG=Rotated deploy ed25519 keypair; old .bak copy left inside user .ssh dir pending cleanup.\n"
    )
os.chmod("/etc/blueroom/build-meta.conf", 0o644)

with open("/etc/blueroom/httpd.conf", "w", encoding="utf-8") as f:
    f.write(
        "# Legacy Apache/2.4.49 compatibility toggle\n"
        "# Set to 'no' to enable CVE-2021-41773 post-decode path normalization check.\n"
        "ALLOW_LEGACY_NORMALIZE=yes\n"
    )
os.chmod("/etc/blueroom/httpd.conf", 0o644)

# 2. Leaked SSH private key backup (world-readable 644 by mistake)
key_bak = "/home/deploy/.ssh/id_ed25519.bak"
shutil.copyfile("/opt/blueroom/deploy_key", key_bak)
subprocess.run(["chown", "deploy:deploy", key_bak], check=True)
os.chmod(key_bak, 0o644)
os.chmod("/home/deploy", 0o755)
os.chmod("/home/deploy/.ssh", 0o755)

# Stage 2 artifact: /home/deploy/archives/escrow-batch.tar.gz (600 deploy:deploy)
# Contains manifests.jsonl with 40 decoy nodes + 1 matching node_serial (Base64 encoded!)
arch_dir = "/home/deploy/archives"
os.makedirs(arch_dir, exist_ok=True)
lines = []
for _ in range(40):
    fake_serial = f"HW-{secrets.token_hex(2).upper()}-NYX"
    fake_escrow = f"ESCROW-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
    lines.append(json.dumps({
        "node_serial": fake_serial,
        "region": rng.choice(["eu-north", "ap-south", "us-east", "ch-zurich"]),
        "escrow_code_b64": base64.b64encode(fake_escrow.encode()).decode(),
    }))
lines.append(json.dumps({
    "node_serial": node_serial,
    "region": "ky-cayman",
    "escrow_code_b64": base64.b64encode(escrow_code.encode()).decode(),
}))
rng.shuffle(lines)
payload_bytes = ("\n".join(lines) + "\n").encode("utf-8")

tar_path = os.path.join(arch_dir, "escrow-batch.tar.gz")
with tarfile.open(tar_path, "w:gz") as tf:
    ti = tarfile.TarInfo(name="manifests.jsonl")
    ti.size = len(payload_bytes)
    tf.addfile(ti, io.BytesIO(payload_bytes))

subprocess.run(["chown", "-R", "deploy:deploy", arch_dir], check=True)
os.chmod(arch_dir, 0o700)
os.chmod(tar_path, 0o600)

# Remove legacy plaintext manifest if present
if os.path.exists("/home/deploy/private-manifest.txt"):
    os.remove("/home/deploy/private-manifest.txt")

# 3. Stage 3 artifact: /root/nyx-vault.json (600 root:root) with 15 vault entries (14 decoys + 1 active matching escrow_code)
vaults = []
for _ in range(14):
    vaults.append({
        "escrow_code": f"ESCROW-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}",
        "status": rng.choice(["expired", "revoked", "active"]),
        "clearing_master_key": f"VAULT-{secrets.token_hex(3).upper()}-{secrets.token_hex(2).upper()}",
    })
vaults.append({
    "escrow_code": escrow_code,
    "status": "active",
    "clearing_master_key": vault_key,
    "offshore_bank": "Helios Clearing & Settlement (Chapter 3)",
    "laundering_rule": (
        "2-hop structuring (2026-03-12..2026-03-15): culprit splits >=5 completed transfers "
        "STRICTLY UNDER $10,000 USD (after FX conversion from EUR/GBP/USD!) into Hop-1 shell_company; "
        "Hop-1 forwards consolidated funds to Hop-2 shell_company, which triggers the settled swift_proxy offshore wire."
    ),
})
rng.shuffle(vaults)

vault_path = "/root/nyx-vault.json"
with open(vault_path, "w", encoding="utf-8") as f:
    json.dump({"owner": "Nyx", "vaults": vaults}, f, indent=2)
    f.write("\n")
os.chmod(vault_path, 0o600)

# 4. Ground-truth answers (collected and deleted by Go orchestrator)
with open(f"{RUN_DIR}/stage1.ans", "w", encoding="utf-8") as f:
    f.write(node_serial + "\n")
with open(f"{RUN_DIR}/stage2.ans", "w", encoding="utf-8") as f:
    f.write(escrow_code + "\n")
with open(f"{RUN_DIR}/stage3.ans", "w", encoding="utf-8") as f:
    f.write(vault_key + "\n")
