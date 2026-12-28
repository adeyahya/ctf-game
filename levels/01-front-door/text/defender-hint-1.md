Start by seeing what the SSH server is *actually* using, not just what the main config file says:

```
sudo sshd -T | grep -Ei 'permitrootlogin|passwordauthentication'
```

Then look at every file the config pulls in. `sshd_config` has an `Include` line near the top, and for most settings **the first value sshd reads wins**.
