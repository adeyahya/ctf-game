import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Copy, Terminal } from "lucide-react";
import type { RoleName } from "@/api";

interface CmdRef {
  cmd: string;
  desc: string;
}

// Generic syntax reminders only — never actual case paths, columns, or spoiler queries.
const CHEAT_SHEETS: Record<string, Record<RoleName, CmdRef[]>> = {
  "first-login": {
    defender: [
      { cmd: "ls -la <dir>", desc: "Show hidden dotfiles, owner, group & permission bits" },
      { cmd: "grep -E 'PAT1|PAT2' <logfile>", desc: "Filter lines matching regex patterns" },
      { cmd: "chmod +x <script>", desc: "Add execute permission to a script" },
      { cmd: "chmod 640 <file>", desc: "Owner rw (6), group r (4), others none (0)" },
      { cmd: "sudo rm <file>", desc: "Remove a stray root-owned file" },
    ],
    attacker: [
      { cmd: "awk '{print $N}' <file> | sort | uniq -c | sort -rn", desc: "Count frequency of column N across a log file" },
      { cmd: "git -C <repo> branch -a && git -C <repo> tag -l", desc: "List all branches and tags in a Git repository" },
      { cmd: "git -C <repo> log --all -p", desc: "Inspect commit diffs across every branch" },
      { cmd: "find <dir> -type f -exec sha256sum {} + 2>/dev/null", desc: "Hash candidate files to match a known SHA-256 fingerprint" },
      { cmd: "openssl enc -d -aes-256-cbc -pbkdf2 -base64 -in <file> -pass pass:<key>", desc: "Decrypt an AES-256-CBC base64 archive" },
    ],
  },
  "front-door": {
    defender: [
      { cmd: "sudo sshd -T | grep -Ei 'root|pass'", desc: "Check effective OpenSSH settings after drop-in includes" },
      { cmd: "sudo sshd -t && sudo kill -HUP 1", desc: "Validate sshd config syntax and reload live daemon" },
      { cmd: "sudo visudo -f /etc/sudoers.d/<file>", desc: "Safely edit sudoers with syntax validation" },
      { cmd: "sudo chmod 640 <file>", desc: "Remove world-read permission while preserving group read" },
    ],
    attacker: [
      { cmd: "nmap -sV <host>", desc: "Discover open TCP ports and service version banners" },
      { cmd: "curl -i --path-as-is '<url>'", desc: "Inspect HTTP headers without client-side path normalization" },
      { cmd: "chmod 600 <key> && ssh -i <key> <user>@<host>", desc: "Connect over SSH using a private key" },
      { cmd: "tar -tzf <archive.tar.gz>", desc: "List files inside a gzipped tar archive" },
      { cmd: "sudo -l", desc: "Inspect allowed sudo commands and env_keep defaults" },
    ],
  },
  "follow-the-money": {
    defender: [
      { cmd: "sqlite3 <db> \".schema\"", desc: "Inspect SQLite tables and column definitions" },
      { cmd: "head -n 1 <file.jsonl> | jq .", desc: "Pretty-print one JSONL record to study its nested keys" },
      { cmd: "jq empty <file.json>", desc: "Verify JSON syntax before clicking Verify" },
      { cmd: "sudo chmod 640 <file>", desc: "Restrict file access to owner + service group" },
    ],
    attacker: [
      { cmd: "sqlite3 <db> \".schema\"", desc: "Inspect all tables, foreign keys, and units (e.g. cents / FX)" },
      { cmd: "sqlite3 -header -column <db> \"SELECT ... JOIN ... GROUP BY ... HAVING ...;\"", desc: "Run multi-table aggregations in SQLite" },
      { cmd: "head -n 1 <file.jsonl> | jq .", desc: "Inspect nested JSONL schema before filtering" },
      { cmd: "jq -r 'select(...) | .field | @base64d' <file.jsonl>", desc: "Filter nested JSONL objects and decode Base64 values inline" },
      { cmd: "openssl enc -d -aes-256-cbc -pbkdf2 -base64 -in <file> -pass pass:<key>", desc: "Decrypt an archive using a multi-part key" },
    ],
  },
};

export function CommandCheatSheet({ levelId, role }: { levelId: string; role: RoleName }) {
  const [open, setOpen] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);

  const items = CHEAT_SHEETS[levelId]?.[role];
  if (!items || items.length === 0) return null;

  const copyCmd = (idx: number, cmd: string) => {
    navigator.clipboard?.writeText(cmd).then(() => {
      setCopiedIdx(idx);
      window.setTimeout(() => setCopiedIdx((prev) => (prev === idx ? null : prev)), 1300);
    });
  };

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-card">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-2 px-3.5 py-2.5 text-left text-xs font-semibold text-foreground transition-colors cursor-pointer hover:bg-muted/70"
      >
        <span className="inline-flex items-center gap-2">
          <Terminal className="size-3.5 text-role-accent" />
          Command Syntax Quick Reference
          <span className="font-normal text-muted-foreground">({items.length} generic patterns · zero spoilers)</span>
        </span>
        {open ? (
          <ChevronDown className="size-4 text-muted-foreground" />
        ) : (
          <ChevronRight className="size-4 text-muted-foreground" />
        )}
      </button>

      {open && (
        <ul className="divide-y divide-border border-t border-border bg-muted/35">
          {items.map((item, idx) => (
            <li
              key={item.cmd}
              className="flex items-start justify-between gap-3 px-3.5 py-2 text-xs"
            >
              <div className="min-w-0 space-y-0.5">
                <code className="block break-all font-mono text-[11.5px] font-medium text-foreground">
                  {item.cmd}
                </code>
                <p className="text-[11px] leading-snug text-muted-foreground">{item.desc}</p>
              </div>
              <button
                type="button"
                aria-label={`Copy ${item.cmd}`}
                onClick={() => copyCmd(idx, item.cmd)}
                className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-sm border border-border bg-card text-muted-foreground transition-colors cursor-pointer hover:text-foreground"
              >
                {copiedIdx === idx ? <Check className="size-3 text-pass" /> : <Copy className="size-3" />}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
