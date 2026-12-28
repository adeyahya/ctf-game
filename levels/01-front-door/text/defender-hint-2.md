Changing the file is not enough: the running server must reload it. Check your config first, because a typo will stop sshd from coming back:

```
sudo sshd -t && sudo kill -HUP 1
```

(In this container sshd is process 1.) Before turning passwords off, put your own public key in `~/.ssh/authorized_keys` and confirm a key login works **from a second terminal**.
