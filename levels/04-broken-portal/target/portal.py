#!/usr/bin/env python3
"""Vespera Logistics REST API (Book II Chapter 2).

Deliberately exposes 3 classic OWASP API security flaws controlled by
/etc/portal/security.conf (read live per request so Defender fixes apply immediately):
  1. ENFORCE_OWNER_CHECK=no   -> Broken Object-Level Authorization (IDOR) on /api/shipments/<id>
  2. ENABLE_DEBUG_STATUS=yes  -> /api/status/debug exposes jwt_key_sha256 & key policy
  3. Weak dictionary JWT_SECRET -> HS256 secret found in /usr/share/wordlists/portal-keys.txt
"""

import base64
import hashlib
import hmac
import http.server
import json
import os
import socketserver
import sqlite3
import urllib.parse

CONF_PATH = "/etc/portal/security.conf"
DB_PATH = "/var/lib/portal/portal.db"


def load_conf() -> dict[str, str]:
    cfg = {
        "ENFORCE_OWNER_CHECK": "no",
        "ENABLE_DEBUG_STATUS": "yes",
        "JWT_SECRET": "vespera1",
    }
    try:
        with open(CONF_PATH, "r", encoding="utf-8") as f:
            for line in f:
                s = line.strip()
                if not s or s.startswith("#") or "=" not in s:
                    continue
                k, v = s.split("=", 1)
                cfg[k.strip()] = v.strip()
    except OSError:
        pass
    return cfg


def b64u_enc(data: bytes) -> str:
    return base64.urlsafe_b64encode(data).rstrip(b"=").decode("ascii")


def b64u_dec(s: str) -> bytes:
    pad = "=" * ((4 - len(s) % 4) % 4)
    return base64.urlsafe_b64decode(s + pad)


def sign_jwt(payload: dict, secret: str) -> str:
    hdr = b64u_enc(json.dumps({"alg": "HS256", "typ": "JWT"}, separators=(",", ":")).encode())
    body = b64u_enc(json.dumps(payload, separators=(",", ":")).encode())
    sig = hmac.new(secret.encode(), f"{hdr}.{body}".encode(), hashlib.sha256).digest()
    return f"{hdr}.{body}.{b64u_enc(sig)}"


def verify_jwt(token: str, secret: str) -> dict | None:
    parts = token.split(".")
    if len(parts) != 3:
        return None
    hdr_b64, body_b64, sig_b64 = parts
    try:
        hdr = json.loads(b64u_dec(hdr_b64))
        if hdr.get("alg") != "HS256":
            return None
        expected = b64u_enc(hmac.new(secret.encode(), f"{hdr_b64}.{body_b64}".encode(), hashlib.sha256).digest())
        if not hmac.compare_digest(expected, sig_b64):
            return None
        return json.loads(b64u_dec(body_b64))
    except Exception:
        return None


class PortalHandler(http.server.BaseHTTPRequestHandler):
    server_version = "VesperaPortal/1.4"
    sys_version = ""

    def log_message(self, fmt, *args):
        pass

    def send_json(self, code: int, obj: dict):
        raw = (json.dumps(obj, indent=2) + "\n").encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(raw)))
        self.end_headers()
        self.wfile.write(raw)

    def current_user(self, cfg: dict[str, str]) -> dict | None:
        auth = self.headers.get("Authorization", "")
        if not auth.startswith("Bearer "):
            return None
        return verify_jwt(auth[7:].strip(), cfg["JWT_SECRET"])

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/api/login":
            self.send_json(404, {"error": "not found"})
            return
        length = int(self.headers.get("Content-Length", "0") or 0)
        try:
            body = json.loads(self.rfile.read(min(length, 4096)).decode("utf-8"))
        except Exception:
            self.send_json(400, {"error": "invalid json"})
            return
        user = str(body.get("username", ""))
        pw = str(body.get("password", ""))
        conn = sqlite3.connect(DB_PATH)
        row = conn.execute("SELECT username, role, own_shipment_id FROM users WHERE username=? AND password=?", (user, pw)).fetchone()
        conn.close()
        if not row:
            self.send_json(401, {"error": "invalid credentials"})
            return
        cfg = load_conf()
        tok = sign_jwt({"sub": row[0], "role": row[1], "kid": "v1"}, cfg["JWT_SECRET"])
        self.send_json(200, {"token": tok, "username": row[0], "role": row[1], "your_shipment": f"/api/shipments/{row[2]}"})

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        path = parsed.path
        qs = urllib.parse.parse_qs(parsed.query)
        cfg = load_conf()

        if path == "/api/health":
            self.send_json(200, {"status": "ok", "service": "vespera-portal"})
            return

        if path in ("/", "/api/docs"):
            self.send_json(200, {
                "service": "Vespera Internal Logistics API",
                "endpoints": [
                    "GET /api/health",
                    "POST /api/login  {\"username\":\"...\",\"password\":\"...\"}",
                    "GET /api/shipments/<id>  (Bearer JWT)",
                    "GET /api/status/debug",
                    "GET /api/auditor/records  (Bearer JWT, role=auditor)",
                    "GET /api/auditor/audit-log?page=1..5  (Bearer JWT, role=auditor)",
                ],
            })
            return

        if path == "/api/status/debug":
            if cfg.get("ENABLE_DEBUG_STATUS", "no").lower() not in ("yes", "true", "1"):
                self.send_json(403, {"error": "debug diagnostics disabled"})
                return
            secret_hash = hashlib.sha256(cfg["JWT_SECRET"].encode()).hexdigest()
            self.send_json(200, {
                "debug": True,
                "jwt_alg": "HS256",
                "jwt_kid": "v1",
                "jwt_key_sha256": secret_hash,
                "key_policy_note": "Dev rotated HS256 secret from /usr/share/wordlists/portal-keys.txt — TODO: replace with 32-byte random key!",
            })
            return

        claims = self.current_user(cfg)
        if not claims:
            self.send_json(401, {"error": "missing or invalid Bearer JWT"})
            return

        if path.startswith("/api/shipments/"):
            sid_str = path[len("/api/shipments/"):]
            if not sid_str.isdigit():
                self.send_json(400, {"error": "shipment id must be numeric"})
                return
            conn = sqlite3.connect(DB_PATH)
            row = conn.execute(
                "SELECT id, owner, destination, status, dispatch_ref, notes FROM shipments WHERE id=?",
                (int(sid_str),),
            ).fetchone()
            conn.close()
            if not row:
                self.send_json(404, {"error": "shipment not found"})
                return
            enforce = cfg.get("ENFORCE_OWNER_CHECK", "no").lower() in ("yes", "true", "1")
            if enforce and claims.get("role") != "auditor" and row[1] != claims.get("sub"):
                self.send_json(403, {"error": "forbidden: shipment belongs to another account"})
                return
            self.send_json(200, {
                "id": row[0],
                "owner": row[1],
                "destination": row[2],
                "status": row[3],
                "dispatch_ref": row[4],
                "notes": row[5],
            })
            return

        if path == "/api/auditor/records":
            if claims.get("role") != "auditor":
                self.send_json(403, {"error": "forbidden: requires role=auditor"})
                return
            conn = sqlite3.connect(DB_PATH)
            rows = conn.execute("SELECT record_id, owner, clearance_code, active FROM clearance_records").fetchall()
            conn.close()
            self.send_json(200, {
                "records": [
                    {"record_id": r[0], "owner": r[1], "clearance_code": r[2], "active": bool(r[3])}
                    for r in rows
                ]
            })
            return

        if path == "/api/auditor/audit-log":
            if claims.get("role") != "auditor":
                self.send_json(403, {"error": "forbidden: requires role=auditor"})
                return
            page = max(1, min(5, int(qs.get("page", ["1"])[0]) if qs.get("page", ["1"])[0].isdigit() else 1))
            per_page = 20
            offset = (page - 1) * per_page
            conn = sqlite3.connect(DB_PATH)
            rows = conn.execute(
                "SELECT seq, ts, actor, dispatch_ref, clearance_code, cluster_node, action FROM audit_events ORDER BY seq LIMIT ? OFFSET ?",
                (per_page, offset),
            ).fetchall()
            conn.close()
            self.send_json(200, {
                "page": page,
                "total_pages": 5,
                "events": [
                    {
                        "seq": r[0], "ts": r[1], "actor": r[2],
                        "dispatch_ref": r[3], "clearance_code": r[4],
                        "cluster_node": r[5], "action": r[6],
                    }
                    for r in rows
                ],
            })
            return

        self.send_json(404, {"error": "not found"})


class ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer(("0.0.0.0", 8090), PortalHandler) as httpd:
        httpd.serve_forever()
