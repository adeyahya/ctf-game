## Chapter 2 Mission: Auditing the Burner Box (Det. Maya Chen)

The decrypted handoff from Chapter 1 points straight to Nyx's offshore burner node (`target`). You are starting on an isolated forensic workstation on the same internal lab network.

> **No `BR{...}` shortcuts:** Each stage requires genuine security analysis and unlocks the next dispatch in the story.

### Case Context
- Chapter 1's archive revealed a legacy **Apache/2.4.49** static asset proxy on a non-standard port.
- Nyx also left behind an exposed SSH key backup and an unsafe `sudoers` environment rule.

### Progressive Stages
1. **Stage 1:** Enumerate open services on `target`, review **Files → Security Reference**, and retrieve `NODE_SERIAL` from `/etc/blueroom/build-meta.conf`.
2. **Stage 2 & 3:** Unlock automatically as you verify each piece of evidence. Remember to record the laundering rule from `/root/nyx-vault.json` in your **Notebook** for Chapter 3!
