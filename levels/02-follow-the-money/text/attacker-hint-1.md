Start with `/var/log/ledger/wire-api.jsonl`. Use `jq` to filter for events that carry a `debug_token` field:

```
jq -r 'select(.debug_token != null) | .debug_token' /var/log/ledger/wire-api.jsonl
```

Notice the `tx_id` on that same `offshore_settlement` event — it tells you exactly which transfer to inspect in SQLite!
