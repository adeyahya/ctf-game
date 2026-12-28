Before searching the whole disk blindly, read the logs you already have access to! Check `/var/log/acme/onboarding.log` for warnings or errors:

```
grep -E 'WARN|ERROR' /var/log/acme/onboarding.log
```

Those lines point directly to the two locations where sensitive files were left behind.
