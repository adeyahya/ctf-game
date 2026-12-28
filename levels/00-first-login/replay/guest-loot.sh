#!/bin/sh
# Exploit replay for Defender verification on Chapter 1.
# Passes (exit 0) ONLY if guest cannot read any hidden .enc drop in /var/tmp
# AND cannot read /etc/acme/secret-note.txt.
set -eu

for f in /var/tmp/.*.enc; do
  [ -e "$f" ] || continue
  if su -s /bin/sh guest -c "test -r '$f'" 2>/dev/null; then
    echo "FAIL: guest can still read $f"
    exit 1
  fi
done

if su -s /bin/sh guest -c 'test -r /etc/acme/secret-note.txt' 2>/dev/null; then
  echo "FAIL: guest can still read /etc/acme/secret-note.txt"
  exit 1
fi

echo "PASS: guest cannot access encrypted drops or ops secret note."
exit 0
