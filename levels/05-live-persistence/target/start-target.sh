#!/bin/sh
set -eu
su -s /bin/sh metrics -c 'python3 /usr/local/lib/metrics-exporter.py' &
exec /usr/sbin/sshd -D -e
