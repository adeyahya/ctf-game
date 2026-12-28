#!/usr/bin/env python3
"""Procedural binary PCAP generator for Book II Chapter 1 (The Packet Trail).

Writes a spec-compliant PCAP (/var/capture/border-tap.pcap) with 1,000+ real
Ethernet/IPv4/UDP(DNS) and TCP(HTTP) packets dissectable by tshark & tcpdump:
- 900+ benign background DNS & HTTP packets across 20 internal hosts (10.44.1.x)
- 2 red-herring external DNS domains (non-TXT / non-hex) + decoy HTTP Basic Auth headers
- 1 compromised host IP (10.44.1.x) sending:
  a) 6 out-of-order DNS TXT queries `<seq>.<hexchunk>.<rogue-domain>` encoding `VSP-KEY-XXXX-XXXX`
  b) 1 HTTP POST /api/v1/relay carrying `Authorization: Basic <b64(marrow:BEACON-XXXX-XXXX)>`
"""

import base64
import os
import random
import secrets
import socket
import struct
import subprocess

RUN_DIR = "/run/blueroom"
os.makedirs(RUN_DIR, exist_ok=True)
os.chmod(RUN_DIR, 0o700)

rng = random.SystemRandom()

PCAP_PATH = "/var/capture/border-tap.pcap"

# 1. Dynamic case secrets
internal_hosts = [f"10.44.1.{i}" for i in range(11, 35)]
compromised_ip = rng.choice(internal_hosts)
other_hosts = [ip for ip in internal_hosts if ip != compromised_ip]

rogue_domain = f"ns-sync-{secrets.token_hex(2)}.net"
decoy_domain_a = f"telemetry-{secrets.token_hex(2)}.net"
decoy_domain_b = f"cdn-probe-{secrets.token_hex(2)}.org"

vsp_key = f"VSP-KEY-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"
beacon_token = f"BEACON-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}"


def ip_checksum(data: bytes) -> int:
    if len(data) % 2:
        data += b"\x00"
    s = 0
    for i in range(0, len(data), 2):
        s += (data[i] << 8) + data[i + 1]
    while s >> 16:
        s = (s & 0xFFFF) + (s >> 16)
    return (~s) & 0xFFFF


def build_ipv4(src_ip: str, dst_ip: str, proto: int, payload: bytes) -> bytes:
    src = socket.inet_aton(src_ip)
    dst = socket.inet_aton(dst_ip)
    total_len = 20 + len(payload)
    ident = rng.randint(1, 65534)
    hdr_no_cs = struct.pack("!BBHHHBBH4s4s", 0x45, 0, total_len, ident, 0x4000, 64, proto, 0, src, dst)
    cs = ip_checksum(hdr_no_cs)
    hdr = struct.pack("!BBHHHBBH4s4s", 0x45, 0, total_len, ident, 0x4000, 64, proto, cs, src, dst)
    return hdr + payload


def build_eth(ipv4_pkt: bytes) -> bytes:
    dst_mac = b"\x02\x42\xac\x11\x00\x01"
    src_mac = b"\x02\x42\xac\x11\x00\x02"
    return dst_mac + src_mac + b"\x08\x00" + ipv4_pkt


def build_dns_query(src_ip: str, dst_ip: str, qname: str, qtype: int = 1) -> bytes:
    txid = rng.randint(1, 65535)
    dns_hdr = struct.pack("!HHHHHH", txid, 0x0100, 1, 0, 0, 0)
    labels = b"".join(bytes([len(lbl)]) + lbl.encode("ascii") for lbl in qname.split(".")) + b"\x00"
    dns_body = dns_hdr + labels + struct.pack("!HH", qtype, 1)
    udp_len = 8 + len(dns_body)
    udp_hdr = struct.pack("!HHHH", rng.randint(33000, 62000), 53, udp_len, 0)
    return build_eth(build_ipv4(src_ip, dst_ip, 17, udp_hdr + dns_body))


def build_http_tcp(src_ip: str, dst_ip: str, http_payload: bytes, sport: int, seq: int = 1001) -> bytes:
    src = socket.inet_aton(src_ip)
    dst = socket.inet_aton(dst_ip)
    dport = 80
    tcp_no_cs = struct.pack("!HHIIBBHHH", sport, dport, seq, 1, 0x50, 0x18, 65535, 0, 0)
    pseudo = struct.pack("!4s4sBBH", src, dst, 0, 6, len(tcp_no_cs) + len(http_payload))
    cs = ip_checksum(pseudo + tcp_no_cs + http_payload)
    tcp_hdr = struct.pack("!HHIIBBHHH", sport, dport, seq, 1, 0x50, 0x18, 65535, cs, 0)
    return build_eth(build_ipv4(src_ip, dst_ip, 6, tcp_hdr + http_payload))


packets = []
base_sec = 1773540000  # 2026-03-15 UTC

# Background DNS noise (820 normal queries)
benign_domains = [
    "updates.debian.org", "cdn.vespera.local", "ntp.internal.local",
    "metrics.corp.local", "api.github.com", "packages.cloud.local", "auth.internal.local",
]
for i in range(820):
    ts = base_sec + rng.randint(0, 3600)
    host = rng.choice(internal_hosts)
    dom = rng.choice(benign_domains)
    packets.append((ts, rng.randint(0, 999999), build_dns_query(host, "10.44.0.53", dom, qtype=1)))

# Red Herring DNS A queries (high noise from another host, NOT TXT / NOT hex!)
decoy_host = other_hosts[0]
for i in range(25):
    ts = base_sec + rng.randint(100, 3400)
    packets.append((ts, rng.randint(0, 999999), build_dns_query(decoy_host, "10.44.0.53", f"ping-{i:02d}.{decoy_domain_a}", qtype=1)))
for i in range(8):
    ts = base_sec + rng.randint(100, 3400)
    packets.append((ts, rng.randint(0, 999999), build_dns_query(other_hosts[1], "10.44.0.53", f"health-check-{i}.{decoy_domain_b}", qtype=16)))

# TRUE DNS TXT EXFILTRATION: split hex of vsp_key into 6 ordered chunks, sent OUT OF ORDER!
full_hex = vsp_key.encode("ascii").hex()  # 34 hex chars
chunk_size = 6
chunks = [full_hex[i:i + chunk_size] for i in range(0, len(full_hex), chunk_size)]
indexed_chunks = list(enumerate(chunks, start=1))
rng.shuffle(indexed_chunks)
for seq_no, hex_part in indexed_chunks:
    ts = base_sec + rng.randint(400, 2900)
    qname = f"{seq_no:02d}.{hex_part}.{rogue_domain}"
    packets.append((ts, rng.randint(0, 999999), build_dns_query(compromised_ip, "10.44.0.53", qname, qtype=16)))

# Background HTTP traffic (65 normal requests + decoy Basic Auth from OTHER hosts!)
for i in range(55):
    ts = base_sec + rng.randint(0, 3600)
    host = rng.choice(other_hosts)
    req = (
        f"GET /health?node={i} HTTP/1.1\r\n"
        "Host: portal.vespera.local\r\n"
        "User-Agent: healthcheck/2.1\r\n"
        "\r\n"
    ).encode("ascii")
    packets.append((ts, rng.randint(0, 999999), build_http_tcp(host, "10.44.0.80", req, rng.randint(40000, 59000))))

for i in range(10):
    ts = base_sec + rng.randint(100, 3500)
    host = rng.choice(other_hosts)
    fake_auth = base64.b64encode(f"svc-probe:BEACON-{secrets.token_hex(2).upper()}-{secrets.token_hex(2).upper()}".encode()).decode()
    req = (
        "POST /api/v1/relay HTTP/1.1\r\n"
        "Host: relay.vespera.local\r\n"
        f"Authorization: Basic {fake_auth}\r\n"
        "Content-Length: 15\r\n"
        "\r\n"
        '{"status":"ok"}'
    ).encode("ascii")
    packets.append((ts, rng.randint(0, 999999), build_http_tcp(host, "10.44.0.80", req, rng.randint(40000, 59000))))

# TRUE HTTP POST /api/v1/relay from compromised_ip with Marrow's Basic Auth BEACON token!
real_auth = base64.b64encode(f"marrow:{beacon_token}".encode()).decode()
real_body = '{"next":"portal:8090","role":"courier"}'
real_http = (
    "POST /api/v1/relay HTTP/1.1\r\n"
    "Host: relay.vespera.local\r\n"
    f"Authorization: Basic {real_auth}\r\n"
    "Content-Type: application/json\r\n"
    f"Content-Length: {len(real_body)}\r\n"
    "\r\n"
    f"{real_body}"
).encode("ascii")
packets.append((base_sec + 3120, 442100, build_http_tcp(compromised_ip, "10.44.0.80", real_http, 54321)))

packets.sort(key=lambda x: (x[0], x[1]))

# Write standard PCAP file
with open(PCAP_PATH, "wb") as f:
    f.write(struct.pack("<IHHiIII", 0xA1B2C3D4, 2, 4, 0, 0, 65535, 1))
    for ts_sec, ts_usec, raw in packets:
        f.write(struct.pack("<IIII", ts_sec, ts_usec, len(raw), len(raw)))
        f.write(raw)

subprocess.run(["chown", "root:netmon", PCAP_PATH], check=True)
os.chmod(PCAP_PATH, 0o644)

# Also record ground-truth metadata for Defender verification (root-only, outside /run/blueroom)
os.makedirs("/opt/blueroom", exist_ok=True)
with open("/opt/blueroom/expected.json", "w", encoding="utf-8") as f:
    import json
    json.dump({
        "compromised_ip": compromised_ip,
        "rogue_domain": rogue_domain,
        "beacon_token": beacon_token,
    }, f)
os.chmod("/opt/blueroom/expected.json", 0o600)

# Write ground-truth answers for Go orchestrator (wiped right after provision)
with open(f"{RUN_DIR}/stage1.ans", "w", encoding="utf-8") as f:
    f.write(compromised_ip + "\n")
with open(f"{RUN_DIR}/stage2.ans", "w", encoding="utf-8") as f:
    f.write(vsp_key + "\n")
with open(f"{RUN_DIR}/stage3.ans", "w", encoding="utf-8") as f:
    f.write(beacon_token + "\n")
