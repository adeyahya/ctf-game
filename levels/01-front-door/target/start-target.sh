#!/bin/sh
set -eu
# Launch vulnerable Apache/2.4.49 static proxy as unprivileged www-data on port 8080.
su -s /bin/sh www-data -c 'python3 /usr/local/lib/blueroom/httpd-2449.py' &
# Exec sshd as PID 1 so Defender's `sudo kill -HUP 1` continues to reload sshd cleanly.
exec /usr/sbin/sshd -D -e
