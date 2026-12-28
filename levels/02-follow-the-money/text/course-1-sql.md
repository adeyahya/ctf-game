## What is structuring (smurfing)?

Banks automatically report single wire transfers of **$10,000 or more** to anti-money-laundering (AML) regulators. Launderers try to dodge this trigger by breaking a large sum into several rapid transfers just below the threshold — e.g. five transfers of `$9,450–$9,900` within 30 minutes.

## Spotting it with SQLite

Instead of eyeballing hundreds of rows, `GROUP BY` and `HAVING` expose structuring in a single query:

```
sqlite3 -header -column /var/lib/ledger/transactions.db "
  SELECT from_account, to_account, COUNT(*) AS n, SUM(amount) AS total
  FROM transfers
  WHERE amount < 10000
  GROUP BY from_account, to_account
  HAVING n >= 4;
"
```

Once you have the destination `to_account`, `JOIN` it with `shell_companies` to uncover the front company name! Try clicking the SQL filter presets in the interactive lab above.
