For sudo, always edit with `visudo` so a syntax error can't lock everyone out:

```
sudo visudo -f /etc/sudoers.d/deploy
```

A sudoers rule can name an exact command instead of `ALL`.

For the secrets file, look at its owner, group and mode with `ls -l`. Which group is it in, and what does the last digit of the mode mean?
