Every engagement starts with reconnaissance. Find out what `target` is running and which SSH authentication methods it accepts before trying to get in:

```
nmap -sV target
ssh -v -o PreferredAuthentications=none deploy@target
```

Look closely at the `Authentications that can continue:` line. If `password` is on that list, the server accepts password logins over the network.
