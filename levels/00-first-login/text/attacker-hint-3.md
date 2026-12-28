For the second flag, inspect `/etc/acme/` and check the file permissions:

```
ls -la /etc/acme/
```

Because `secret-note.txt` has mode `644` (`-rw-r--r--`), even the unprivileged `guest` user can read it with `cat /etc/acme/secret-note.txt`.
