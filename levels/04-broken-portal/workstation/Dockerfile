# Book II Chapter 2 Workstation: API auditing toolkit (curl, jq, python3, nmap).
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client curl jq python3 nmap procps less vim-tiny nano ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /usr/share/wordlists \
 && useradd -m -s /bin/bash player

COPY wordlists/portal-keys.txt /usr/share/wordlists/portal-keys.txt
RUN chmod 644 /usr/share/wordlists/portal-keys.txt

COPY workstation/motd /etc/motd

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/sbin/sshd", "-D", "-e"]
