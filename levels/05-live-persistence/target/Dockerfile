# Book II Chapter 3: Live Linux Incident Response, Persistence Hunting & X.509 PKI Forensics.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client sudo iproute2 procps netcat-openbsd openssl python3 \
      jq less vim-tiny nano ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /etc/ssl/vespera /usr/local/lib/.sys-cache /usr/local/sbin /opt/blueroom

# Accounts:
#   responder - Defender / Incident Responder (has sudo).
#   irteam    - Attacker / Bureau IR Investigator (read-only triage shell, no sudo).
#   metrics   - Legitimate service user running metrics-exporter on 127.0.0.1:9100.
RUN useradd -m -s /bin/bash -G sudo responder \
 && useradd -m -s /bin/bash irteam \
 && useradd -m -s /usr/sbin/nologin metrics

RUN printf 'PermitRootLogin no\nPasswordAuthentication yes\n' > /etc/ssh/sshd_config.d/00-book2-ch3.conf

COPY target/metrics-exporter.py /usr/local/lib/metrics-exporter.py
COPY target/generate-case.py /usr/local/sbin/generate-case.py
COPY target/start-target.sh /usr/local/sbin/start-target.sh
RUN chmod 755 /usr/local/sbin/start-target.sh \
 && chmod 644 /usr/local/lib/metrics-exporter.py \
 && chmod 700 /usr/local/sbin/generate-case.py

COPY target/motd /etc/motd

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/local/sbin/start-target.sh"]
