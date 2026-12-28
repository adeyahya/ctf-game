#!/usr/bin/env python3
"""Legitimate local metrics exporter on 127.0.0.1:9100 (Defender must keep alive)."""

import http.server
import socketserver


class MetricsHandler(http.server.BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def do_GET(self):
        body = b"vespera_node_up 1\n"
        self.send_response(200)
        self.send_header("Content-Type", "text/plain")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


class ReusableTCPServer(socketserver.ThreadingTCPServer):
    allow_reuse_address = True


if __name__ == "__main__":
    with ReusableTCPServer(("127.0.0.1", 9100), MetricsHandler) as srv:
        srv.serve_forever()
