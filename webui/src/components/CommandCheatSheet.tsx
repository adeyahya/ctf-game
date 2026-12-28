import { useState } from "react";
import { Check, ChevronDown, ChevronRight, Copy, Terminal } from "lucide-react";
import type { RoleName } from "@/api";

interface CmdRef {
  cmd: string;
  desc: string;
}

const CHEAT_SHEETS: Record<string, Record<RoleName, CmdRef[]>> = {
  "first-login": {
    defender: [
      { cmd: "ls -la <dir>", desc: "Show all files (including hidden .dotfiles), owner, group & mode" },
      { cmd: "grep -E 'WARN|ERROR' <file>", desc: "Filter log lines matching multiple keywords" },
      { cmd: "chmod +x <script>", desc: "Add execute permission so a script can run directly" },
      { cmd: "chmod 640 <file>", desc: "Owner rw (6), group r (4), others none (0)" },
      { cmd: "sudo rm <file>", desc: "Remove a file owned by root" },
    ],
    attacker: [
      { cmd: "grep -E 'WARN|ERROR' <file>", desc: "Scan readable logs for paths & misconfiguration clues" },
      { cmd: "ls -la <dir>", desc: "Spot hidden dotfiles and world-readable modes (-rw-r--r--)" },
      { cmd: "find /var/tmp -maxdepth 2", desc: "List every file in a directory tree, including dotfiles" },
      { cmd: "cat <file>", desc: "Print file contents to inspect flags or notes" },
    ],
  },
  "front-door": {
    defender: [
      { cmd: "sudo sshd -T | grep -Ei 'root|pass'", desc: "Inspect effective SSH settings after all drop-in includes" },
      { cmd: "sudo sshd -t && sudo kill -HUP 1", desc: "Validate SSH syntax and reload running sshd without dropping SSH" },
      { cmd: "ssh-copy-id -o ProxyJump=jump@127.0.0.1:2201 admin@target", desc: "Install your SSH public key before disabling passwords" },
      { cmd: "sudo visudo -f /etc/sudoers.d/<file>", desc: "Safely edit sudo rules with automatic syntax checking" },
      { cmd: "ls -l <file> && sudo chmod 640 <file>", desc: "Inspect owner:group and remove world-read permission" },
    ],
    attacker: [
      { cmd: "nmap -sV target", desc: "Discover open ports and service versions on target" },
      { cmd: "ssh -v -o PreferredAuthentications=none user@target", desc: "Probe which SSH auth methods the server offers" },
      { cmd: "hydra -l <user> -P /usr/share/wordlists/common.txt -t 4 -f ssh://target", desc: "Test a wordlist against an SSH account" },
      { cmd: "sudo -l", desc: "List which commands your current user can run via sudo" },
      { cmd: "ls -la /etc/blueroom/", desc: "Check directory contents and loose file permissions" },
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
          Command Reference
          <span className="font-normal text-muted-foreground">({items.length} useful commands · no spoilers)</span>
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
