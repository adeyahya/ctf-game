#!/bin/sh
# Exploit replay for Book II Chapter 1 Defender verification.
set -eu

if su -s /bin/sh scout -c 'test -r /var/capture/border-tap.pcap' 2>/dev/null; then
  echo "FAIL: scout can still read /var/capture/border-tap.pcap" >&2
  exit 1
fi

exit 0
