Query the `memo` column of the consolidated offshore transfer (`TX-9047`) directly in SQLite:

```
sqlite3 /var/lib/ledger/transactions.db "SELECT tx_id, memo FROM transfers WHERE tx_id = 'TX-9047';"
```

Paste that `BR{...}` value into the flag form to finish the Syndicate side.
