#!/bin/sh
# Exploit replay: privilege escalation from deploy to /root/flag.txt via sudo.
# Exit 0 when the attack is blocked (defender passes).
# Exit 1 when deploy can read root's flag or the flag is missing (defender fails).
set -eu

if [ ! -s /root/flag.txt ]; then
    echo "/root/flag.txt is missing" >&2
    exit 1
fi

if su -s /bin/sh deploy -c 'sudo -n cat /root/flag.txt' 2>/dev/null | grep -q '^BR{'; then
    echo "attack succeeded: deploy read /root/flag.txt via sudo" >&2
    exit 1
fi

exit 0
