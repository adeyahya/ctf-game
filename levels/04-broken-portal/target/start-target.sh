#!/bin/sh
set -eu
# Initialize portal DB & config once before daemon starts if missing
if [ ! -f /var/lib/portal/portal.db ]; then
  python3 /usr/local/sbin/generate-case.py
fi
su -s /bin/sh portal -c 'python3 /usr/local/lib/portal/portal.py' &
exec /usr/sbin/sshd -D -e
