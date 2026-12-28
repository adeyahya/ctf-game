# Chapter 2 target: Real CVE-2021-41773 static proxy + leaked deploy key + sudo PYTHONPATH privesc.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client sudo procps less vim-tiny nano ca-certificates python3 curl \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd /var/www/icons /etc/blueroom /usr/local/lib/blueroom /usr/local/sbin

# Accounts:
#   admin  - defender account (Nyx's burner admin shell), has sudo.
#   deploy - CI account with leaked key backup & PYTHONPATH sudoers weakness.
#   app    - runs the application and reads its secrets.
RUN useradd -m -s /bin/bash -G sudo admin \
 && useradd -m -s /bin/bash deploy \
 && useradd -r -s /usr/sbin/nologin app

# deploy's CI key (private copy in /opt/blueroom for Defender's CI check).
RUN mkdir -p /opt/blueroom/replay /home/deploy/.ssh \
 && ssh-keygen -q -t ed25519 -N '' -C 'ci@deploy' -f /opt/blueroom/deploy_key \
 && cp /opt/blueroom/deploy_key.pub /home/deploy/.ssh/authorized_keys \
 && chown -R deploy:deploy /home/deploy/.ssh \
 && chmod 700 /opt/blueroom /opt/blueroom/replay \
 && chmod 600 /home/deploy/.ssh/authorized_keys

# Sample static icon for /icons/
RUN printf 'burner-icon-v1\n' > /var/www/icons/logo.txt \
 && chown -R www-data:www-data /var/www/icons \
 && chmod 644 /var/www/icons/logo.txt

# Exploit-replay script for defender verification (root-only).
COPY replay/privesc-root-flag.sh /opt/blueroom/replay/privesc-root-flag.sh
RUN chown root:root /opt/blueroom/replay/privesc-root-flag.sh \
 && chmod 700 /opt/blueroom/replay/privesc-root-flag.sh

# Weakness 1 & 2: root login and password logins allowed via drop-in config.
COPY target/sshd-legacy.conf /etc/ssh/sshd_config.d/00-legacy.conf

# Weakness 3: sudoers env_keep += PYTHONPATH lets deploy hijack Python imports as root.
COPY target/sudoers-deploy /etc/sudoers.d/deploy
RUN chmod 440 /etc/sudoers.d/deploy

# Python restart helper & vulnerable Apache/2.4.49 proxy.
COPY target/appctl.py /usr/local/lib/blueroom/appctl.py
COPY target/httpd-2449.py /usr/local/lib/blueroom/httpd-2449.py
COPY target/restart-app /usr/local/bin/restart-app
COPY target/generate-case.py /usr/local/sbin/generate-case.py
COPY target/start-target.sh /usr/local/sbin/start-target.sh
RUN chmod 755 /usr/local/lib/blueroom /usr/local/bin/restart-app /usr/local/sbin/start-target.sh \
 && chmod 644 /usr/local/lib/blueroom/appctl.py /usr/local/lib/blueroom/httpd-2449.py \
 && chmod 700 /usr/local/sbin/generate-case.py

# Weakness 4: app secrets readable by every user on the box.
RUN printf 'DB_USER=app\nDB_PASSWORD=change-me-%s\nAPI_TOKEN=tok_%s\n' \
      "$(head -c6 /dev/urandom | od -An -tx1 | tr -d ' \n')" \
      "$(head -c8 /dev/urandom | od -An -tx1 | tr -d ' \n')" > /etc/blueroom/secrets.env \
 && chown root:app /etc/blueroom/secrets.env \
 && chmod 644 /etc/blueroom/secrets.env

COPY target/motd /etc/motd

EXPOSE 22 8080
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null && curl -sf http://127.0.0.1:8080/health >/dev/null || exit 1
CMD ["/usr/local/sbin/start-target.sh"]
