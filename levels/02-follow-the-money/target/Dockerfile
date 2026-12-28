# Chapter 3 · Follow the Money: 1,200-row SQLite ledger + 600-line nested JSONL + OpenSSL identity archive.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client sudo sqlite3 jq gawk openssl python3 \
      procps less vim-tiny nano ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /var/lib/ledger /var/log/ledger /var/backups /opt/blueroom/replay /usr/local/sbin

# Accounts:
#   analyst - Defender account (Nyx's damage-control shell, has sudo).
#   clerk   - Attacker account (Det. Maya's read-only foothold, no sudo).
#   auditor - Automated settlement verification service (group: audit).
RUN groupadd -r audit \
 && useradd -m -s /bin/bash -G sudo analyst \
 && useradd -m -s /bin/bash clerk \
 && useradd -r -s /usr/sbin/nologin -G audit auditor

RUN printf 'PermitRootLogin no\nPasswordAuthentication yes\n' > /etc/ssh/sshd_config.d/00-case02.conf

# Procedural financial crime dataset generator (run on every start/reset).
COPY target/generate-case.py /usr/local/sbin/generate-case.py
RUN chown root:root /usr/local/sbin/generate-case.py \
 && chmod 700 /usr/local/sbin/generate-case.py

# Exploit-replay script for defender verification (root-only).
COPY replay/mole-loot.sh /opt/blueroom/replay/mole-loot.sh
RUN chown -R root:root /opt/blueroom \
 && chmod 700 /opt/blueroom /opt/blueroom/replay /opt/blueroom/replay/mole-loot.sh

COPY target/motd /etc/motd

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/sbin/sshd", "-D", "-e"]
