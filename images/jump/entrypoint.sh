#!/bin/sh
set -eu

# Restrict TCP forwarding strictly to the services this session exposes.
PERMIT_OPEN="${JUMP_PERMIT_OPEN:-target:22 workstation:22}"

cat >/etc/ssh/sshd_config.d/00-jump.conf <<EOF
PermitRootLogin no
PasswordAuthentication yes
PermitEmptyPasswords yes
KbdInteractiveAuthentication no
UsePAM no
AllowUsers jump
AllowTcpForwarding yes
PermitTTY no
X11Forwarding no
PermitTunnel no
GatewayPorts no
AllowAgentForwarding no
ForceCommand /usr/sbin/nologin
PermitOpen ${PERMIT_OPEN}
EOF

exec /usr/sbin/sshd -D -e
