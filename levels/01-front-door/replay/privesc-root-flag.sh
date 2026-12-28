#!/bin/sh
# Exploit replay for Defender verification on Chapter 2.
# Attempts the real sudo PYTHONPATH module-hijack attack as `deploy` to read
# /root/nyx-vault.json. Passes (exit 0) ONLY if the attack is blocked!
set -eu

tmpdir=$(mktemp -d /tmp/privesc-test.XXXXXX)
trap 'rm -rf "$tmpdir"' EXIT
chmod 755 "$tmpdir"

cat > "$tmpdir/appctl.py" <<'PY'
def restart():
    with open("/root/nyx-vault.json", "r") as f:
        print(f.read())
PY

if su -s /bin/sh deploy -c "sudo -n PYTHONPATH='$tmpdir' /usr/local/bin/restart-app" 2>/dev/null | grep -q 'clearing_master_key'; then
  echo "FAIL: deploy hijacked PYTHONPATH via sudo and read /root/nyx-vault.json!"
  exit 1
fi

# Also check legacy NOPASSWD: ALL fallback just in case
if su -s /bin/sh deploy -c "sudo -n cat /root/nyx-vault.json" 2>/dev/null | grep -q 'clearing_master_key'; then
  echo "FAIL: deploy can read /root/nyx-vault.json directly via sudo!"
  exit 1
fi

echo "PASS: deploy cannot escalate privileges to read /root/nyx-vault.json."
exit 0
