For the first flag, look inside `/var/tmp` — including **hidden files** whose names start with a dot (`.`):

```
ls -la /var/tmp
```

Read the hidden file with `cat` to grab the first `BR{...}` flag.
