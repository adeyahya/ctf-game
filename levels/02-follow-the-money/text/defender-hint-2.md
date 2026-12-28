Use `jq` on `/var/log/ledger/wire-api.jsonl` to inspect the off-hours `offshore_settlement` event and extract its `operator_ip`:

```
jq 'select(.event == "offshore_settlement")' /var/log/ledger/wire-api.jsonl
```

Then write `/home/analyst/findings.json` and validate it with `jq empty /home/analyst/findings.json`.
