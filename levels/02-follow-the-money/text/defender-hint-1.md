Start by inspecting the SQLite tables and finding rapid transfers just under `$10,000`:

```
sqlite3 -header -column /var/lib/ledger/transactions.db "
  SELECT from_account, to_account, COUNT(*) AS cnt, SUM(amount) AS total
  FROM transfers
  WHERE amount < 10000
  GROUP BY from_account, to_account
  HAVING cnt >= 4;
"
```

Then join the receiving account against `shell_companies` to get the exact `name`.
