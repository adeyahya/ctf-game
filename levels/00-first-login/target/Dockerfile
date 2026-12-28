# Tier 0 onboarding sandbox: Linux navigation, log reading, and basic permissions.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client sudo procps less vim-tiny nano findutils ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /var/log/acme /etc/acme /opt/blueroom/replay

# Accounts:
#   intern  - defender account, has sudo (with password).
#   guest   - unprivileged attacker/scout account (no sudo).
#   monitor - service user in group ops that reads /etc/acme/secret-note.txt.
RUN groupadd -r ops \
 && useradd -m -s /bin/bash -G sudo intern \
 && useradd -m -s /bin/bash guest \
 && useradd -r -s /usr/sbin/nologin -G ops monitor

# Password logins stay enabled on this Tier 0 sandbox (SSH hardening is Tier 1).
RUN printf 'PermitRootLogin no\nPasswordAuthentication yes\n' > /etc/ssh/sshd_config.d/00-onboarding.conf

# Task 1: realistic onboarding log containing an incident entry and clues.
COPY target/onboarding.log /var/log/acme/onboarding.log
RUN chmod 644 /var/log/acme/onboarding.log

# Task 2: health-check script missing execute permission (644 instead of 755).
COPY target/health-check /usr/local/bin/health-check
RUN chown root:root /usr/local/bin/health-check \
 && chmod 644 /usr/local/bin/health-check

# Exploit-replay script for defender verification (root-only).
COPY replay/guest-loot.sh /opt/blueroom/replay/guest-loot.sh
RUN chown -R root:root /opt/blueroom \
 && chmod 700 /opt/blueroom /opt/blueroom/replay /opt/blueroom/replay/guest-loot.sh

COPY target/motd /etc/motd

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/sbin/sshd", "-D", "-e"]
