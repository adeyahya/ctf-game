Now that you have a shell as `deploy`, enumerate what this account is allowed to do locally before looking for anything exotic:

```
sudo -l
ls -la /etc/blueroom/
```

Check whether `deploy` can run commands as `root` without a password, and use that access to read `/root/flag.txt`.
