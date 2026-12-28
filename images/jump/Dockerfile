# Minimal SSH ProxyJump bastion sitting between the host (127.0.0.1) and the
# internal lab network. Players cannot get a shell here; sshd only forwards TCP
# to the host:port pairs listed in JUMP_PERMIT_OPEN.
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends openssh-server procps \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd \
 && useradd -M -d / -s /usr/sbin/nologin jump \
 && passwd -d jump

COPY entrypoint.sh /usr/local/bin/entrypoint.sh
RUN chmod 755 /usr/local/bin/entrypoint.sh

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/local/bin/entrypoint.sh"]
