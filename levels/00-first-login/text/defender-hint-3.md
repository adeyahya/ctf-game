Check the permissions on the health script and the ops note with `ls -l`:

```
ls -l /usr/local/bin/health-check /etc/acme/secret-note.txt
```

- Add execute permission to the script: `sudo chmod +x /usr/local/bin/health-check` (and test it by running `/usr/local/bin/health-check`).
- For `/etc/acme/secret-note.txt` (owned by `root:ops`), remove the `others` read bit while keeping `group` read intact: `sudo chmod 640 /etc/acme/secret-note.txt`.
