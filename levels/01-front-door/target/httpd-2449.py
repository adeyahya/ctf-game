#!/usr/bin/env python3
"""Faithful lab reproduction of CVE-2021-41773 (Apache HTTP Server 2.4.49).

In Apache 2.4.49, ap_normalize_path() checked for '..' segments BEFORE
percent-decoding '%2e', allowing crafted URLs like:
  /icons/.%2e/.%2e/.%2e/.%2e/etc/passwd
to escape the document root when requested with `curl --path-as-is`.

Defender can patch this without breaking /health by setting
ALLOW_LEGACY_NORMALIZE=no in /etc/blueroom/httpd.conf.
"""

import http.server
import os
import posixpath
import socketserver
import urllib.parse

CONF_PATH = "/etc/blueroom/httpd.conf"
DOC_ROOT = "/var/www/icons"


def allow_legacy_normalize() -> bool:
    try:
        with open(CONF_PATH, "r", encoding="utf-8") as f:
            for line in f:
                s = line.strip()
                if s.startswith("ALLOW_LEGACY_NORMALIZE="):
                    return s.split("=", 1)[1].strip().lower() in ("yes", "true", "1")
    except OSError:
        pass
    return False


class Apache2449Handler(http.server.BaseHTTPRequestHandler):
    server_version = "Apache/2.4.49"
    sys_version = "(Unix)"

    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        raw_path = self.path.split("?", 1)[0]

        if raw_path == "/health":
            body = b'{"status":"ok","service":"burner-static-proxy"}\n'
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if raw_path in ("/", "/index.html"):
            body = (
                b"<html><head><title>Burner Asset Proxy</title></head>"
                b"<body><h1>Asset Node Online</h1>"
                b"<p>Static aliases: <code>/icons/</code>, <code>/health</code></p>"
                b"</body></html>\n"
            )
            self.send_response(200)
            self.send_header("Content-Type", "text/html")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return

        if not raw_path.startswith("/icons/"):
            self.send_error(404, "Not Found")
            return

        # Step 1: Reject literal ".." before decoding (the exact CVE-2021-41773 flaw!)
        if ".." in raw_path:
            self.send_error(403, "Forbidden: path traversal blocked")
            return

        # Step 2: Percent-decode path
        decoded = urllib.parse.unquote(raw_path)
        rel = decoded[len("/icons/"):]

        # If Defender patched ALLOW_LEGACY_NORMALIZE=no, reject traversal AFTER decoding too!
        if not allow_legacy_normalize():
            if ".." in decoded or "\\" in decoded:
                self.send_error(403, "Forbidden: CVE-2021-41773 patch active")
                return
            candidate = os.path.realpath(os.path.join(DOC_ROOT, rel.lstrip("/")))
            if not candidate.startswith(os.path.realpath(DOC_ROOT)):
                self.send_error(403, "Forbidden")
                return
        else:
            # Vulnerable Apache 2.4.49 behavior: normalize decoded path without re-checking DOC_ROOT
            candidate = posixpath.normpath(os.path.join(DOC_ROOT, rel))

        try:
            with open(candidate, "rb") as f:
                data = f.read()
        except PermissionError:
            self.send_error(403, "Forbidden")
            return
        except OSError:
            self.send_error(404, "Not Found")
            return

        self.send_response(200)
        self.send_header("Content-Type", "text/plain; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


class ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer(("0.0.0.0", 8080), Apache2449Handler) as httpd:
        httpd.serve_forever()
