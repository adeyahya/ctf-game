import type { LevelSummary, RoleName, TabMode } from "./api";

export const ROLE_LABEL: Record<TabMode, string> = {
  learn: "Learn",
  defender: "Defender",
  attacker: "Attacker",
};

export const ROLE_ORDER: RoleName[] = ["defender", "attacker"];

export const TIER_NAME: Record<number, string> = {
  0: "Tier 0 · Basics",
  1: "Tier 1 · Access & Sudo",
  2: "Tier 2 · Network & Firewall",
  3: "Tier 3 · Incident Response",
  4: "Tier 4 · Web & TLS",
};

export interface UpcomingLevel {
  id: string;
  code: string;
  tier: number;
  title: string;
  summary: string;
  skills: string[];
}

export const UPCOMING_LEVELS: UpcomingLevel[] = [
  {
    id: "first-login",
    code: "00",
    tier: 0,
    title: "First Login & Logs",
    summary: "Navigate a Linux host, inspect users and permissions, and read system logs.",
    skills: ["ssh", "ls -la", "journalctl", "grep"],
  },
  {
    id: "stray-listener",
    code: "02",
    tier: 2,
    title: "The Stray Listener",
    summary: "Find an internal service accidentally bound to 0.0.0.0 and restrict it to localhost.",
    skills: ["ss -tlnp", "systemd", "127.0.0.1 binding"],
  },
  {
    id: "packet-gate",
    code: "03",
    tier: 2,
    title: "Packet Gate (nftables)",
    summary: "Write default-deny firewall rules without dropping active SSH or app traffic.",
    skills: ["nftables", "stateful rules", "egress control"],
  },
  {
    id: "ghost-cron",
    code: "04",
    tier: 3,
    title: "Persistence Hunt",
    summary: "Track down and evict hidden backdoors across cron, systemd, SSH keys and UID 0 accounts.",
    skills: ["crontab", "authorized_keys", "/etc/passwd", "process audit"],
  },
  {
    id: "breach-timeline",
    code: "05",
    tier: 3,
    title: "Auth Log Forensics",
    summary: "Reconstruct how an intruder entered the server by analyzing auth logs and shell history.",
    skills: ["auth.log", "timeline", "IOC extraction"],
  },
  {
    id: "leaked-env",
    code: "06",
    tier: 4,
    title: "Exposed .git & .env",
    summary: "Stop nginx from serving repository metadata and secrets, and lock down TLS headers.",
    skills: ["nginx", "security headers", "TLS"],
  },
];

export type CampaignEntry =
  | (LevelSummary & { code: string; locked: false })
  | (UpcomingLevel & { locked: true });

export function levelCode(levels: LevelSummary[], idx: number): string {
  const hasTier0 = levels.some((x) => x.tier === 0);
  const num = hasTier0 ? idx : idx + 1;
  return String(num).padStart(2, "0");
}

export function campaignEntries(levels: LevelSummary[]): CampaignEntry[] {
  const realIds = new Set(levels.map((l) => l.id));
  const real: CampaignEntry[] = levels.map((lv, i) => ({
    ...lv,
    code: levelCode(levels, i),
    locked: false,
  }));
  const upcoming: CampaignEntry[] = UPCOMING_LEVELS.filter((u) => !realIds.has(u.id)).map((u) => ({
    ...u,
    locked: true,
  }));
  return [...real, ...upcoming].sort((a, b) => a.tier - b.tier || a.code.localeCompare(b.code));
}

export function scoreTotals(levels: LevelSummary[]) {
  let earned = 0;
  let possible = 0;
  let cleared = 0;
  let totalRoles = 0;
  for (const lv of levels) {
    for (const r of ROLE_ORDER) {
      if (!lv.roles?.[r]) continue;
      totalRoles++;
      possible += lv.points?.[r] || 0;
      const p = lv.progress?.[r];
      if (p) {
        earned += p.score || 0;
        if (p.completed) cleared++;
      }
    }
  }
  return { earned, possible, cleared, totalRoles };
}
