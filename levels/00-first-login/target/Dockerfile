# Chapter 1 · The Breadcrumb (Linux DFIR, 360-line log correlation, Git forensics, OpenSSL decryption).
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client sudo procps less vim-tiny nano findutils \
      ca-certificates git openssl python3 \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /var/log/acme /etc/acme /opt/blueroom/replay /usr/local/lib/blueroom

# Accounts:
#   intern  - defender account (Nyx's staging shell), has sudo.
#   guest   - unprivileged attacker/detective foothold (no sudo).
#   monitor - service user in group ops that reads /etc/acme/secret-note.txt.
RUN groupadd -r ops \
 && useradd -m -s /bin/bash -G sudo intern \
 && useradd -m -s /bin/bash guest \
 && useradd -r -s /usr/sbin/nologin -G ops monitor

RUN printf 'PermitRootLogin no\nPasswordAuthentication yes\n' > /etc/ssh/sshd_config.d/00-onboarding.conf

# Health-check script missing execute permission (644 instead of 755).
COPY target/health-check /usr/local/bin/health-check
RUN chown root:root /usr/local/bin/health-check \
 && chmod 644 /usr/local/bin/health-check

# Procedural DFIR case generator (run on every lab start/reset via level.yaml setup).
COPY target/generate-case.py /usr/local/lib/blueroom/generate-case.py
RUN chown root:root /usr/local/lib/blueroom/generate-case.py \
 && chmod 700 /usr/local/lib/blueroom/generate-case.py

# Exploit-replay script for defender verification (root-only).
COPY replay/guest-loot.sh /opt/blueroom/replay/guest-loot.sh
RUN chown -R root:root /opt/blueroom \
 && chmod 700 /opt/blueroom /opt/blueroom/replay /opt/blueroom/replay/guest-loot.sh

COPY target/motd /etc/motd

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/sbin/sshd", "-D", "-e"]
