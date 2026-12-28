# The "target": a small company server set up in a hurry.
# Everything that is wrong with it is deliberate and listed in ../SOLUTION.md.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client sudo procps less vim-tiny nano ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd

# Accounts:
#   admin  - you, the defender. Has full sudo (with password).
#   deploy - CI uses this to restart the app. Logs in with a key.
#   app    - runs the application and reads its secrets.
RUN useradd -m -s /bin/bash -G sudo admin \
 && useradd -m -s /bin/bash deploy \
 && useradd -r -s /usr/sbin/nologin app

# deploy's CI key. The private half stays in /opt/blueroom (root only) so the
# game can check that CI still works after you harden the box.
RUN mkdir -p /opt/blueroom/replay /home/deploy/.ssh \
 && ssh-keygen -q -t ed25519 -N '' -C 'ci@deploy' -f /opt/blueroom/deploy_key \
 && cp /opt/blueroom/deploy_key.pub /home/deploy/.ssh/authorized_keys \
 && chown -R deploy:deploy /home/deploy/.ssh \
 && chmod 700 /home/deploy/.ssh /opt/blueroom /opt/blueroom/replay \
 && chmod 600 /home/deploy/.ssh/authorized_keys

# Exploit-replay script for defender verification (root-only).
COPY replay/privesc-root-flag.sh /opt/blueroom/replay/privesc-root-flag.sh
RUN chown root:root /opt/blueroom/replay/privesc-root-flag.sh \
 && chmod 700 /opt/blueroom/replay/privesc-root-flag.sh

# Weakness 1 and 2: root login and password logins allowed, via a drop-in that
# wins over the main sshd_config (first value read wins).
COPY target/sshd-legacy.conf /etc/ssh/sshd_config.d/00-legacy.conf

# Weakness 3: deploy can run anything as root without a password.
COPY target/sudoers-deploy /etc/sudoers.d/deploy
RUN chmod 440 /etc/sudoers.d/deploy

# The one command deploy actually needs.
COPY target/restart-app /usr/local/bin/restart-app
RUN chmod 755 /usr/local/bin/restart-app

# Weakness 4: app secrets are readable by every user on the box.
RUN mkdir -p /etc/blueroom \
 && printf 'DB_USER=app\nDB_PASSWORD=change-me-%s\nAPI_TOKEN=tok_%s\n' "$(head -c6 /dev/urandom | od -An -tx1 | tr -d ' \n')" "$(head -c8 /dev/urandom | od -An -tx1 | tr -d ' \n')" > /etc/blueroom/secrets.env \
 && chown root:app /etc/blueroom/secrets.env \
 && chmod 644 /etc/blueroom/secrets.env

COPY target/motd /etc/motd

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
# sshd is PID 1. Reload it after config changes with: sudo kill -HUP 1
CMD ["/usr/sbin/sshd", "-D", "-e"]
