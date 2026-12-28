## Filtering noisy logs with `grep`

Real log files can have thousands of lines. Instead of reading every line by hand, use `grep` to print only the lines matching a pattern:

```
grep ERROR /var/log/acme/onboarding.log
grep -E 'ERROR|WARN' /var/log/acme/onboarding.log
```

The `-E` flag lets you match multiple words separated by `|`.

## Fixing permissions with `chmod`

Two `chmod` patterns come up on almost every Linux server:

- **Make a script runnable:** `sudo chmod +x /usr/local/bin/health-check` adds the execute (`x`) bit so the OS can run the script directly.
- **Stop other users reading a group-shared file:** `sudo chmod 640 /etc/acme/secret-note.txt` keeps owner (`6` = `rw-`) and group (`4` = `r--`) working while setting others to `0` (`---`).

Try the interactive permission simulator above to test `644` vs `640` vs `600`, then jump into **Defender** or **Attacker**!
