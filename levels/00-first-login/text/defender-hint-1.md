Start by searching the log for errors and warnings using `grep`:

```
grep -E 'ERROR|WARN' /var/log/acme/onboarding.log
```

The `ERROR` line contains `INCIDENT_ID=INC-...`. Save it into `/home/intern/report.txt` with `echo`:

```
echo "INC-...." > /home/intern/report.txt
```
