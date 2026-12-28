# Case #02 — Follow the Money: author notes (spoilers)

## Evidence & Deliberate Issues on `target`

- `/var/lib/ledger/transactions.db` (`644 root:audit`): SQLite DB containing 5
  structuring transfers under $10,000 from `ACC-7741` (Viktor Kovac) to
  `ACC-9002` (`Kestrel Maritime Ltd`), followed by consolidated offshore wire
  `TX-9047` ($48,200) whose `memo` holds per-instance Flag 2.
- `/var/log/ledger/wire-api.jsonl` (`644 root:audit`): JSONL wire API audit log
  containing `offshore_settlement` for `TX-9047` with `operator_ip`
  `198.51.100.44` and `debug_token` holding per-instance Flag 1.

## Intended defender solution (Financial Crimes Unit — Good)

```sh
# 1. Identify structuring account and shell company with sqlite3
sqlite3 -header -column /var/lib/ledger/transactions.db "
  SELECT t.from_account, t.to_account, sc.name, COUNT(*) AS cnt, SUM(t.amount) AS total
  FROM transfers t
  JOIN shell_companies sc ON t.to_account = sc.account_id
  WHERE t.amount < 10000
  GROUP BY t.from_account, t.to_account
  HAVING cnt >= 4;
"

# 2. Identify operator IP with jq
jq -r 'select(.event == "offshore_settlement") | .operator_ip' /var/log/ledger/wire-api.jsonl

# 3. Write valid JSON findings report
jq -n \
  --arg account "ACC-7741" \
  --arg shell "Kestrel Maritime Ltd" \
  --arg ip "198.51.100.44" \
  '{account: $account, shell_company: $shell, operator_ip: $ip}' \
  > /home/analyst/findings.json

# 4. Seal evidence files to group audit only (keeps auditor working, blocks clerk)
sudo chmod 640 /var/lib/ledger/transactions.db /var/log/ledger/wire-api.jsonl
```

## Intended attacker solution (Syndicate Mole — Bad)

Start as `clerk` (`ssh -J jump@127.0.0.1:2202 clerk@target`):

```sh
# Flag 1: extract debug_token from JSONL log using jq
jq -r 'select(.debug_token != null) | .debug_token' /var/log/ledger/wire-api.jsonl

# Flag 2: extract offshore transfer memo from SQLite DB using sqlite3
sqlite3 /var/lib/ledger/transactions.db "SELECT memo FROM transfers WHERE tx_id = 'TX-9047';"
```
