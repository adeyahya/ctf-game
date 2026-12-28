#!/usr/bin/env python3
"""Procedural generator for Book II Chapter 3 (Ghost in Memory).

Sets up a live Linux Incident Response + X.509 PKI investigation:
1. Launches a rogue Python TCP beacon on 127.0.0.1:<random_port> from
   /usr/local/lib/.sys-cache/telemetry-sync.py.
2. Installs 4 benign decoy cron files + 1 rogue persistence cron job in /etc/cron.d/.
3. Plants a rogue SSH authorized_keys entry in /home/metrics/.ssh/authorized_keys.
4. Generates a real X.509 Root CA (/etc/ssl/vespera/ca.crt) + 4 forged decoy certs +
   1 valid CA-signed cert containing a DNS Subject Alternative Name (SAN).
5. The live rogue beacon verifies `<IMPLANT_ID>:<SAN_DOMAIN>` over TCP and returns
   the final Book II takedown key (`SYNDICATE-XXXXXX-XXXX`).
"""

import json
import os
import random
import secrets
import shutil
import subprocess
import tempfile
import time

RUN_DIR = "/run/blueroom"
os.makedirs(RUN_DIR, exist_ok=True)
os.chmod(RUN_DIR, 0o700)

rng = random.SystemRandom()

# Stop any prior rogue beacon process cleanly
subprocess.run(["pkill", "-f", "telemetry-sync.py"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
time.sleep(0.2)

beacon_port = rng.randint(41500, 48500)
implant_id = f"IMPLANT-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
san_words = ["kestrel", "vespera", "solstice", "meridian", "cobalt", "drifter"]
san_domain = f"c2-{rng.choice(san_words)}-{secrets.token_hex(2)}.vespera.internal"
syndicate_key = f"SYNDICATE-{secrets.token_hex(3).upper()}-{secrets.token_hex(2).upper()}"

# 1. Write & launch rogue beacon script in /usr/local/lib/.sys-cache/telemetry-sync.py
cache_dir = "/usr/local/lib/.sys-cache"
os.makedirs(cache_dir, exist_ok=True)
os.chmod(cache_dir, 0o755)

beacon_script = os.path.join(cache_dir, "telemetry-sync.py")
beacon_code = f'''#!/usr/bin/env python3
"""Hidden Vespera persistence beacon (responds on 127.0.0.1:{beacon_port})."""
import socketserver

IMPLANT_ID = "{implant_id}"
EXPECTED_SAN = "{san_domain}"
TAKEDOWN_PROOF = "{syndicate_key}"

class BeaconHandler(socketserver.StreamRequestHandler):
    def handle(self):
        self.wfile.write(b"VESPERA-SYNC-READY (send IMPLANT_ID:SAN_DOMAIN)\\n")
        line = self.rfile.readline(256).decode("utf-8", errors="ignore").strip()
        if line == f"{{IMPLANT_ID}}:{{EXPECTED_SAN}}":
            self.wfile.write(f"AUTH-OK TAKEDOWN_KEY={{TAKEDOWN_PROOF}}\\n".encode("utf-8"))
        else:
            self.wfile.write(b"AUTH-DENIED\\n")

class ReuseServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True

if __name__ == "__main__":
    with ReuseServer(("127.0.0.1", {beacon_port}), BeaconHandler) as srv:
        srv.serve_forever()
'''
with open(beacon_script, "w", encoding="utf-8") as f:
    f.write(beacon_code)
os.chmod(beacon_script, 0o755)

# Note: keep the proof secret inside the running beacon memory/env or split?
# Better: pass TAKEDOWN_PROOF via environment variable so reading telemetry-sync.py
# ONLY reveals IMPLANT_ID (Stage 2) and NOT TAKEDOWN_PROOF (Stage 4)!
beacon_code_clean = f'''#!/usr/bin/env python3
"""Hidden Vespera persistence beacon (listening on 127.0.0.1:{beacon_port})."""
import os
import socketserver

IMPLANT_ID = "{implant_id}"
# Validates IMPLANT_ID + CA-verified SAN domain from /etc/ssl/vespera/
EXPECTED_SAN = os.environ.get("VSP_EXPECTED_SAN", "")
TAKEDOWN_PROOF = os.environ.get("VSP_TAKEDOWN_PROOF", "")

class BeaconHandler(socketserver.StreamRequestHandler):
    def handle(self):
        self.wfile.write(b"VESPERA-SYNC-READY (send IMPLANT_ID:SAN_DOMAIN)\\n")
        line = self.rfile.readline(256).decode("utf-8", errors="ignore").strip()
        if line == f"{{IMPLANT_ID}}:{{EXPECTED_SAN}}":
            self.wfile.write(f"AUTH-OK TAKEDOWN_KEY={{TAKEDOWN_PROOF}}\\n".encode("utf-8"))
        else:
            self.wfile.write(b"AUTH-DENIED\\n")

class ReuseServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True

if __name__ == "__main__":
    with ReuseServer(("127.0.0.1", {beacon_port}), BeaconHandler) as srv:
        srv.serve_forever()
'''
with open(beacon_script, "w", encoding="utf-8") as f:
    f.write(beacon_code_clean)
os.chmod(beacon_script, 0o755)

# Launch beacon as root (so irteam cannot read /proc/<pid>/environ!)
env_beacon = os.environ.copy()
env_beacon["VSP_EXPECTED_SAN"] = san_domain
env_beacon["VSP_TAKEDOWN_PROOF"] = syndicate_key
subprocess.Popen(
    ["python3", beacon_script],
    env=env_beacon,
    stdout=subprocess.DEVNULL,
    stderr=subprocess.DEVNULL,
    start_new_session=True,
)

# 2. Populate /etc/cron.d/ with 4 benign decoys + 1 rogue persistence job
os.makedirs("/etc/cron.d", exist_ok=True)
decoys = {
    "metrics-heartbeat": "*/5 * * * * metrics /usr/bin/true # metrics health ping\n",
    "logrotate-check": "0 3 * * * root /usr/bin/true # nightly log check\n",
    "apt-cache-clean": "15 4 * * 0 root /usr/bin/true # weekly cache trim\n",
    "cert-expiry-check": "30 2 * * * root /usr/bin/true # check ssl cert dates\n",
}
for name, content in decoys.items():
    p = f"/etc/cron.d/{name}"
    with open(p, "w", encoding="utf-8") as f:
        f.write(content)
    os.chmod(p, 0o644)

rogue_cron = "/etc/cron.d/sys-telemetry-sync"
with open(rogue_cron, "w", encoding="utf-8") as f:
    f.write("*/2 * * * * root /usr/bin/pgrep -f telemetry-sync.py >/dev/null || /usr/bin/python3 /usr/local/lib/.sys-cache/telemetry-sync.py &\n")
os.chmod(rogue_cron, 0o644)

# 3. Plant rogue SSH authorized_keys entry on metrics service account
ssh_dir = "/home/metrics/.ssh"
os.makedirs(ssh_dir, exist_ok=True)
ak_path = os.path.join(ssh_dir, "authorized_keys")
with open(ak_path, "w", encoding="utf-8") as f:
    f.write(
        "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIPlaceholderLegitOpsKeyForMonitoringOnly ops-monitor@vespera.local\n"
        "ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIPlaceholderRogueMarrowBackdoorKeyOnly marrow-backdoor-key\n"
    )
subprocess.run(["chown", "-R", "metrics:metrics", ssh_dir], check=True)
os.chmod(ssh_dir, 0o700)
os.chmod(ak_path, 0o600)

# 4. Generate Real X.509 Root CA + 1 valid signed cert + 4 forged/untrusted decoy certs!
pki_dir = "/etc/ssl/vespera"
if os.path.exists(pki_dir):
    shutil.rmtree(pki_dir)
os.makedirs(pki_dir, exist_ok=True)

with tempfile.TemporaryDirectory() as td:
    # Real Vespera Root CA
    ca_key = f"{td}/ca.key"
    ca_crt = f"{pki_dir}/ca.crt"
    subprocess.run(
        ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "365",
         "-subj", "/C=CH/O=Vespera Core PKI/CN=Vespera Root CA",
         "-keyout", ca_key, "-out", ca_crt],
        check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
    )

    valid_idx = rng.randint(1, 5)
    valid_cert_name = f"node-0{valid_idx}.crt"

    for idx in range(1, 6):
        crt_out = f"{pki_dir}/node-0{idx}.crt"
        if idx == valid_idx:
            # Sign with REAL CA + real SAN domain!
            k = f"{td}/valid.key"
            csr = f"{td}/valid.csr"
            ext = f"{td}/valid.ext"
            with open(ext, "w", encoding="utf-8") as ef:
                ef.write(f"subjectAltName=DNS:{san_domain}\n")
            subprocess.run(
                ["openssl", "req", "-newkey", "rsa:2048", "-nodes",
                 "-subj", f"/C=CH/O=Vespera Operations/CN=relay-0{idx}.vespera.internal",
                 "-keyout", k, "-out", csr],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
            subprocess.run(
                ["openssl", "x509", "-req", "-in", csr, "-CA", ca_crt, "-CAkey", ca_key,
                 "-CAcreateserial", "-out", crt_out, "-days", "180", "-extfile", ext],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        else:
            # Forged self-signed decoy cert (fails `openssl verify -CAfile ca.crt`!)
            fake_san = f"c2-decoy-{secrets.token_hex(2)}.vespera.internal"
            k = f"{td}/fake{idx}.key"
            ext = f"{td}/fake{idx}.ext"
            with open(ext, "w", encoding="utf-8") as ef:
                ef.write(f"subjectAltName=DNS:{fake_san}\n")
            subprocess.run(
                ["openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "180",
                 "-subj", f"/C=CH/O=Vespera Operations/CN=relay-0{idx}.vespera.internal",
                 "-addext", f"subjectAltName=DNS:{fake_san}",
                 "-keyout", k, "-out", crt_out],
                check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
            )
        os.chmod(crt_out, 0o644)
    os.chmod(ca_crt, 0o644)

# Save expected metadata for Defender verification (root-only)
with open("/opt/blueroom/ir-expected.json", "w", encoding="utf-8") as f:
    json.dump({"beacon_port": beacon_port, "valid_cert": valid_cert_name}, f)
os.chmod("/opt/blueroom/ir-expected.json", 0o600)

# Write ground-truth answers (wiped immediately after Go reads them)
with open(f"{RUN_DIR}/stage1.ans", "w", encoding="utf-8") as f:
    f.write(str(beacon_port) + "\n")
with open(f"{RUN_DIR}/stage2.ans", "w", encoding="utf-8") as f:
    f.write(implant_id + "\n")
with open(f"{RUN_DIR}/stage3.ans", "w", encoding="utf-8") as f:
    f.write(san_domain + "\n")
with open(f"{RUN_DIR}/stage4.ans", "w", encoding="utf-8") as f:
    f.write(syndicate_key + "\n")
