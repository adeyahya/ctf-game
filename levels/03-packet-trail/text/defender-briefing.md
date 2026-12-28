## Book II · Ch. 1 Mission: Triage & Seal the Tap Sensor (Marrow · GhostShell)

Detectives hold a `scout` shell on this sensor. Log in as `netops` (`sudo` available) and complete all three tasks:

1. **Write `/home/netops/triage.json`:** Dissect `/var/capture/border-tap.pcap` with `tshark` to record `compromised_ip`, `rogue_domain`, and `beacon_token`.
2. **Sinkhole the Rogue Domain:** Add `0.0.0.0 <rogue_domain>` to `/etc/hosts`.
3. **Lock the Capture (`640`):** Set `/var/capture/border-tap.pcap` to `640` (`root:netmon`) so `scout` is denied while `netmon` still reads it.
