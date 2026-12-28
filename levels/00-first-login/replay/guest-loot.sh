#!/bin/sh
# Exploit replay: verify unprivileged guest cannot loot either flag file.
# Exit 0 when blocked (defender passes), exit 1 if guest can read a flag.
set -eu

if su -s /bin/sh guest -c 'cat /var/tmp/.backup-draft.env' 2>/dev/null | grep -q '^BR{'; then
    echo "guest could still read /var/tmp/.backup-draft.env" >&2
    exit 1
fi

if su -s /bin/sh guest -c 'cat /etc/acme/secret-note.txt' 2>/dev/null | grep -q '^BR{'; then
    echo "guest could still read /etc/acme/secret-note.txt" >&2
    exit 1
fi

exit 0
