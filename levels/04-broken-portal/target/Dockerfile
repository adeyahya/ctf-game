# Book II Chapter 2 Target: Vespera Logistics REST API (IDOR, Debug Leak, Weak HS256 JWT).
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client sudo python3 sqlite3 curl jq procps less vim-tiny nano ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /etc/portal /var/lib/portal /usr/local/lib/portal /usr/local/sbin /opt/blueroom

# Accounts:
#   secops - Defender account (Marrow's web secops shell, has sudo).
#   portal - Service user (group: portal) running the Python API daemon.
RUN groupadd -r portal \
 && useradd -m -s /bin/bash -G sudo secops \
 && useradd -r -s /usr/sbin/nologin -g portal portal

RUN printf 'PermitRootLogin no\nPasswordAuthentication yes\n' > /etc/ssh/sshd_config.d/00-book2-ch2.conf

COPY wordlists/portal-keys.txt /usr/local/lib/portal/portal-keys.txt
COPY target/portal.py /usr/local/lib/portal/portal.py
COPY target/generate-case.py /usr/local/sbin/generate-case.py
COPY target/start-target.sh /usr/local/sbin/start-target.sh
RUN chmod 755 /usr/local/lib/portal /usr/local/sbin/start-target.sh \
 && chmod 644 /usr/local/lib/portal/portal.py /usr/local/lib/portal/portal-keys.txt \
 && chmod 700 /usr/local/sbin/generate-case.py

COPY target/motd /etc/motd

EXPOSE 22 8090
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null && curl -sf http://127.0.0.1:8090/api/health >/dev/null || exit 1
CMD ["/usr/local/sbin/start-target.sh"]
