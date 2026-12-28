## Why a guest account found both flags

You didn't need an exploit or root privileges to steal sensitive files — only basic Linux enumeration:

**Log files as a roadmap.** Readable application or onboarding logs often leak file paths, service names, and misconfigurations.

**Stray hidden files in `/var/tmp`.** A leading dot (`.backup-draft.env`) is not security; anyone running `ls -la` or `find` sees it immediately.

**World-readable files (`644`).** Whenever the last digit of a file mode is `4` or higher, *every* local account on the box can read it. Switch to the **Defender** tab to clean up both leaks without breaking the `monitor` service!
