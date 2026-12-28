## Book II · Ch. 1 Mission: Packet Forensics (Det. Maya Chen)

Nyx was only the courier. The real syndicate — **Vespera**, led by architect **Marrow** — left 950+ raw packets on `/var/capture/border-tap.pcap`.

> Open **Learn → Tool Docs → `tshark & tcpdump`** to learn general PCAP filtering, field extraction, and hex reassembly before crafting your commands!

### Case Facts
- The capture includes 2 decoy DNS domains and 10 decoy HTTP Basic Auth requests from unrelated hosts.
- Vespera's implant exfiltrates hex chunks over out-of-order **DNS `TXT`** queries (`<seq>.<hex>.<domain>.net`) from one compromised internal IP (`10.44.1.x`).
- That same IP sends one cleartext HTTP `POST /api/v1/relay` request.

Verify all **3 Progressive Stages** in order!
