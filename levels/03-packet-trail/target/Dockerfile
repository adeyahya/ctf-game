# Book II Chapter 1: Network Forensics & PCAP Analysis (tshark, tcpdump, xxd, jq).
FROM debian:bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client sudo tshark tcpdump xxd jq gawk python3 \
      procps less vim-tiny nano ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /var/capture /opt/blueroom/replay /usr/local/sbin

# Accounts:
#   netops - Defender account (Marrow's network ops shell, has sudo).
#   scout  - Attacker account (Det. Maya's tap-sensor foothold, no sudo).
#   netmon - Automated capture monitoring service (group: netmon).
RUN groupadd -r netmon \
 && useradd -m -s /bin/bash -G sudo netops \
 && useradd -m -s /bin/bash scout \
 && useradd -r -s /usr/sbin/nologin -g netmon netmon

RUN printf 'PermitRootLogin no\nPasswordAuthentication yes\n' > /etc/ssh/sshd_config.d/00-book2-ch1.conf

COPY target/generate-case.py /usr/local/sbin/generate-case.py
COPY replay/scout-loot.sh /opt/blueroom/replay/scout-loot.sh
RUN chown root:root /usr/local/sbin/generate-case.py /opt/blueroom/replay/scout-loot.sh \
 && chmod 700 /usr/local/sbin/generate-case.py /opt/blueroom /opt/blueroom/replay /opt/blueroom/replay/scout-loot.sh

COPY target/motd /etc/motd

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/sbin/sshd", "-D", "-e"]
