Inspect the SQLite database tables and schema in `/var/lib/ledger/transactions.db`:

```
sqlite3 /var/lib/ledger/transactions.db ".tables"
sqlite3 /var/lib/ledger/transactions.db ".schema transfers"
```

Look for transfers moving large consolidated sums to an offshore account (or matching the `tx_id` you saw in `wire-api.jsonl`).
