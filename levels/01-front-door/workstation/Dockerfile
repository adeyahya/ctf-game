# The attacker's workstation: an isolated Linux box on the same internal lab
# network as the target. Since the lab network has no internet egress, the
# workstation ships with a preinstalled recon and attack toolkit plus wordlists.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client curl wget iproute2 iputils-ping dnsutils \
      procps less vim-tiny nano ca-certificates \
      nmap hydra sshpass netcat-openbsd python3 jq file \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /usr/share/wordlists /opt/blueroom/replay \
 && useradd -m -s /bin/bash player

COPY wordlists/common.txt /usr/share/wordlists/common.txt
RUN chmod 644 /usr/share/wordlists/common.txt

# Exploit-replay scripts for defender verification: root-only so attacker
# players on this box cannot read them.
COPY replay/ssh-password-attack.sh /opt/blueroom/replay/ssh-password-attack.sh
RUN chown -R root:root /opt/blueroom \
 && chmod 700 /opt/blueroom /opt/blueroom/replay /opt/blueroom/replay/ssh-password-attack.sh

COPY workstation/motd /etc/motd

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/sbin/sshd", "-D", "-e"]
