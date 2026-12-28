# The attacker's workstation: a plain Linux box on the same network as the
# target. It ships with basic client tools only; choosing and learning the
# rest of the toolkit is part of playing the attacker role (see ROADMAP.md).
FROM debian:bookworm-slim

RUN apt-get update \
 && apt-get install -y --no-install-recommends \
      openssh-server openssh-client curl iproute2 iputils-ping dnsutils procps less vim-tiny nano ca-certificates \
 && rm -rf /var/lib/apt/lists/* \
 && mkdir -p /run/sshd \
 && useradd -m -s /bin/bash player

EXPOSE 22
HEALTHCHECK --interval=2s --timeout=2s --retries=15 CMD pgrep -x sshd >/dev/null || exit 1
CMD ["/usr/sbin/sshd", "-D", "-e"]
