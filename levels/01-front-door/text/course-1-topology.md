## What you're connecting to

Every level in Blue Room runs real Linux containers inside an **isolated lab network** (`internal: true`). Nothing inside the lab can reach the internet or your home network.

To let you connect safely from your terminal, a tiny bastion container called **jump** sits on the edge (`127.0.0.1:2201`). It has no interactive shell — it only forwards SSH traffic to the box for your current role:

- **Defender** connects through `jump` straight into **target** as `admin`.
- **Attacker** connects through `jump` into **workstation** as `player`, and attacks **target** over the internal `lab` network.

## What `ssh -J` means

When you press **Start**, the connection panel gives you a command like:

```
ssh -J jump@127.0.0.1:2201 admin@target
```

`-J` stands for **ProxyJump**. OpenSSH connects to `jump` first, opens a tunnel to `target`, and logs you into `target` in one step. You only enter the password for `target` (or `workstation`), never for `jump`.

Switch the modes in the diagram above to see how traffic flows for each role and why internet egress is blocked.
