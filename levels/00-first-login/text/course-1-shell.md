## Essential Linux navigation commands

Once you connect over SSH, you land in your home directory (like `/home/intern` or `/home/guest`). Five commands cover 90% of exploring any Linux server:

- `pwd` — prints your current directory.
- `ls -la` — lists **all** files (including hidden dotfiles starting with `.`) along with their owner, group, and permissions.
- `cd /path` — moves into another directory.
- `cat /path/to/file` — prints a file's contents.
- `find /var/tmp -maxdepth 2` — lists files under a path, including hidden ones.

## Why dotfiles matter

On Linux, any file starting with `.` (like `.env` or `.backup-draft.env`) is hidden from plain `ls`. Toggle **`ls` vs `ls -la`** in the interactive explorer above to see what plain `ls` misses!
