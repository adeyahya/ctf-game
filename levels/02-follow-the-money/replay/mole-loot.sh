#!/bin/sh
# Exploit replay for Chapter 3 Defender verification.
# Passes (exit 0) ONLY if unprivileged clerk cannot read the SQLite DB,
# the JSONL wire log, or the encrypted identity dossier.
set -eu

for f in /var/lib/ledger/transactions.db /var/log/ledger/wire-api.jsonl /var/backups/nyx-identity.enc; do
  if su -s /bin/sh clerk -c "test -r '$f'" 2>/dev/null; then
    echo "FAIL: clerk can still read $f" >&2
    exit 1
  fi
done

echo "PASS: clerk is locked out of all ledger evidence files."
exit 0
