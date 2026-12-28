## Situation

You've been hired to test ACME Widgets' new app server before it goes live. You have written permission to attack **one host only**: `target`, on the same internal lab network as your workstation.

You start on your own **workstation**. Connect using the SSH command and password in the connection panel.

## Workstation

The lab network has no internet access. Your workstation already has common recon and testing tools installed (`nmap`, `hydra`, `sshpass`, `nc`, `curl`, `python3`, `jq`) along with wordlists in `/usr/share/wordlists/`.

## Objectives

- Capture **deploy's flag** in `/home/deploy/flag.txt`.
- Capture **root's flag** in `/root/flag.txt`.

Flags look like `BR{...}` and change every time the level starts. Paste them into the form to score.
