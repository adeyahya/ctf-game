## Reading Linux file modes

Every file on Linux has an **owner**, a **group**, and three permission triplets: **owner**, **group**, and **others**. Each triplet adds up three numbers:

- `4` = **read (`r`)** — view file contents
- `2` = **write (`w`)** — modify file contents
- `1` = **execute (`x`)** — run as a program (or enter a directory)

So `6` (`4+2`) means read+write, `4` means read-only, and `0` means no access at all.

## Security vs. keeping production alive

Imagine `/etc/blueroom/secrets.env` is owned by `root:app` (owner `root`, group `app`):

- **`644` (`rw-r--r--`):** `others` has `4` (read), so **any** user on the server — including a compromised `deploy` account — can steal database passwords.
- **`600` (`rw-------`):** `others` is blocked, **but** group `app` now has `0`, so the application itself crashes!
- **`640` (`rw-r-----`):** `root` can edit, `app` can read, and everyone else gets `Permission denied`.

Click the permission bits or presets above to watch who can read the secrets file at each mode.
