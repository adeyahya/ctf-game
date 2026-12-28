Check the owner and group of both evidence files with `ls -l`:

```
ls -l /var/lib/ledger/transactions.db /var/log/ledger/wire-api.jsonl
```

Both are owned by `root:audit` with mode `644`. Change both to `640` so group `audit` (`auditor`) keeps read access while `clerk` and `nobody` are denied:

```
sudo chmod 640 /var/lib/ledger/transactions.db /var/log/ledger/wire-api.jsonl
```
