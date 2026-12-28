Plain `ls /var/tmp` hides files whose names start with a dot (`.`). Use `-la` to see every file and its permissions:

```
ls -la /var/tmp
```

Once you spot the hidden `.backup-draft.env` file, remove it with `sudo rm /var/tmp/.backup-draft.env`.
