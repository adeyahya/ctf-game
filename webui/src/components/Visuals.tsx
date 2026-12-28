import { useState, type KeyboardEvent } from "react";
import { RotateCw } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Isometric 2.5D prism centred at (cx, cy).
function IsoBox({
  cx,
  cy,
  w,
  d,
  h,
  className,
  label,
  onSelect,
}: {
  cx: number;
  cy: number;
  w: number;
  d: number;
  h: number;
  className: string;
  label: string;
  onSelect: () => void;
}) {
  const top = `${cx},${cy - d} ${cx + w},${cy} ${cx},${cy + d} ${cx - w},${cy}`;
  const left = `${cx - w},${cy} ${cx},${cy + d} ${cx},${cy + d + h} ${cx - w},${cy + h}`;
  const right = `${cx + w},${cy} ${cx},${cy + d} ${cx},${cy + d + h} ${cx + w},${cy + h}`;
  const onKeyDown = (e: KeyboardEvent<SVGGElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect();
    }
  };
  return (
    <g
      className={`iso-node ${className}`}
      tabIndex={0}
      role="button"
      aria-label={label}
      onClick={onSelect}
      onKeyDown={onKeyDown}
    >
      <polygon className="iso-left" points={left} />
      <polygon className="iso-right" points={right} />
      <polygon className="iso-top" points={top} />
    </g>
  );
}

// ---------- 1. Isometric Lab Network Topology -------------------------------

type TopoMode = "defender" | "attacker" | "egress";
type TopoNode = "laptop" | "jump" | "workstation" | "target" | "internet";

const TOPO_INFO: Record<TopoNode, string> = {
  laptop: "Your machine (127.0.0.1). You connect with your normal SSH client using -J (ProxyJump).",
  jump: "Jump bastion (127.0.0.1:2201). Sits on both entry and lab networks, has no shell, and only forwards to the active role's entry service.",
  workstation:
    "Attacker workstation (player@workstation). Isolated inside the lab network with nmap, hydra, sshpass and /usr/share/wordlists/ preinstalled.",
  target:
    "Target server (admin / deploy / app). Isolated inside the lab network with no published ports and no internet access.",
  internet:
    "Public internet & your LAN. Unreachable from inside the lab because the lab network is configured with internal: true.",
};

function TopologyVisual() {
  const [mode, setMode] = useState<TopoMode>("defender");
  const [node, setNode] = useState<TopoNode>("jump");

  const isDef = mode === "defender";
  const isAtk = mode === "attacker";
  const isEgress = mode === "egress";

  const laptopCls = node === "laptop" ? "is-selected" : "";
  const jumpCls = `${node === "jump" ? "is-selected" : ""} ${isDef ? "is-defender" : isAtk ? "is-attacker" : ""}`;
  const wsCls = `${node === "workstation" ? "is-selected" : ""} ${isAtk ? "is-attacker" : isEgress ? "is-fail" : ""}`;
  const tgtCls = `${node === "target" ? "is-selected" : ""} ${isDef ? "is-defender" : isAtk ? "is-attacker" : ""}`;
  const netCls = `${node === "internet" ? "is-selected" : ""} ${isEgress ? "is-fail" : ""}`;

  const flowLaptopJump = isDef
    ? "viz-edge-flow viz-edge-defender"
    : isAtk
      ? "viz-edge-flow viz-edge-attacker"
      : "viz-edge-muted";
  const flowJumpTarget = isDef
    ? "viz-edge-flow viz-edge-defender"
    : isAtk
      ? "viz-edge-blocked"
      : "viz-edge-muted";
  const flowJumpWs = isAtk
    ? "viz-edge-flow viz-edge-attacker"
    : isDef
      ? "viz-edge-blocked"
      : "viz-edge-muted";
  const flowWsTarget = isAtk ? "viz-edge-flow viz-edge-attacker" : "viz-edge-muted";
  const flowEgress = isEgress ? "viz-edge-flow viz-edge-fail" : "viz-edge-blocked";

  const modeCaption = isDef
    ? "Defender flow: ssh -J jump@127.0.0.1:2201 admin@target. Jump permits target:22 only."
    : isAtk
      ? "Attacker flow: ssh -J jump@127.0.0.1:2201 player@workstation, then attack target over lab. Direct jump -> target is blocked."
      : "Egress blocked: lab has internal: true (no default gateway), so neither workstation nor target can reach the internet.";

  return (
    <Card data-viz="topology">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <CardTitle>Interactive lab topology</CardTitle>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Traffic mode">
          <Button variant={isDef ? "learn" : "outline"} size="sm" type="button" aria-pressed={isDef} onClick={() => setMode("defender")}>
            Defender SSH
          </Button>
          <Button variant={isAtk ? "learn" : "outline"} size="sm" type="button" aria-pressed={isAtk} onClick={() => setMode("attacker")}>
            Attacker SSH
          </Button>
          <Button variant={isEgress ? "learn" : "outline"} size="sm" type="button" aria-pressed={isEgress} onClick={() => setMode("egress")}>
            Internet egress
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5">
        <svg className="viz-svg" viewBox="0 0 680 304" role="img" aria-label="Isometric diagram of the isolated Blue Room lab network">
          <title>Blue Room isolated lab network topology</title>
          <polygon className="viz-zone" points="286,28 552,28 552,276 286,276" />
          <text className="viz-zone-label" x={300} y={48}>INTERNAL LAB (internal: true)</text>

          <path className={`viz-edge ${flowLaptopJump}`} d="M 102,150 L 200,150" />
          <path className={`viz-edge ${flowJumpWs}`} d="M 262,136 L 364,92" />
          <path className={`viz-edge ${flowJumpTarget}`} d="M 262,164 L 364,202" />
          <path className={`viz-edge ${flowWsTarget}`} d="M 412,146 L 412,174" />
          <path className={`viz-edge ${flowEgress}`} d="M 454,88 L 542,88" />
          <path className="viz-edge viz-edge-muted" d="M 562,88 L 594,88" />

          <line className={`viz-wall ${isEgress ? "is-alert" : ""}`} x1={552} y1={60} x2={552} y2={116} />
          <circle className={`viz-badge-bg ${isEgress ? "is-fail" : ""}`} cx={552} cy={88} r={10} />
          <path className="viz-badge-icon" d="M 548,84 L 556,92 M 556,84 L 548,92" />

          {isAtk && (
            <>
              <circle className="viz-badge-bg is-fail" cx={312} cy={183} r={9} />
              <path className="viz-badge-icon" d="M 308,179 L 316,187 M 316,179 L 308,187" />
            </>
          )}
          {isDef && (
            <>
              <circle className="viz-badge-bg is-fail" cx={312} cy={114} r={9} />
              <path className="viz-badge-icon" d="M 308,110 L 316,118 M 316,110 L 308,118" />
            </>
          )}

          <IsoBox cx={70} cy={144} w={34} d={18} h={22} className={laptopCls} label="Inspect your laptop" onSelect={() => setNode("laptop")} />
          <text className="viz-label" x={70} y={202} textAnchor="middle">Your laptop</text>
          <text className="viz-sub" x={70} y={217} textAnchor="middle">127.0.0.1</text>

          <IsoBox cx={232} cy={144} w={34} d={18} h={22} className={jumpCls} label="Inspect jump bastion" onSelect={() => setNode("jump")} />
          <text className="viz-label" x={232} y={202} textAnchor="middle">jump</text>
          <text className="viz-sub" x={232} y={217} textAnchor="middle">:2201 bastion</text>

          <IsoBox cx={412} cy={82} w={42} d={18} h={20} className={wsCls} label="Inspect workstation" onSelect={() => setNode("workstation")} />
          <text className="viz-label" x={412} y={85} textAnchor="middle">workstation</text>
          <text className="viz-sub" x={412} y={138} textAnchor="middle">player · nmap · hydra</text>

          <IsoBox cx={412} cy={198} w={42} d={18} h={20} className={tgtCls} label="Inspect target server" onSelect={() => setNode("target")} />
          <text className="viz-label" x={412} y={201} textAnchor="middle">target</text>
          <text className="viz-sub" x={412} y={254} textAnchor="middle">admin · deploy · sshd</text>

          <IsoBox cx={624} cy={82} w={30} d={16} h={18} className={netCls} label="Inspect internet" onSelect={() => setNode("internet")} />
          <text className="viz-label" x={624} y={134} textAnchor="middle">Internet</text>
          <text className="viz-sub" x={624} y={149} textAnchor="middle">blocked</text>
        </svg>

        <p className="text-xs leading-relaxed text-foreground">
          <strong>Flow:</strong> {modeCaption}
        </p>
        <p className="text-xs leading-relaxed text-muted-foreground">
          <strong>Selected node ({node}):</strong> {TOPO_INFO[node]}
        </p>
      </CardContent>
    </Card>
  );
}

// ---------- 2. Interactive Linux Shell & Dotfile Explorer -------------------

type ShellDir = "vartmp" | "etcacme" | "varlog";

function ShellNavVisual() {
  const [dir, setDir] = useState<ShellDir>("vartmp");
  const [showAll, setShowAll] = useState(false);

  const isTmp = dir === "vartmp";
  const isEtc = dir === "etcacme";
  const isLog = dir === "varlog";

  const cmd = isLog
    ? showAll
      ? "grep -E 'WARN|ERROR' /var/log/acme/onboarding.log"
      : "ls -la /var/log/acme"
    : `${showAll ? "ls -la" : "ls"} ${isTmp ? "/var/tmp" : "/etc/acme"}`;

  let lines: string[] = [];
  let caption = "";
  let boxCls = "";
  if (isTmp) {
    if (showAll) {
      boxCls = "is-fail";
      lines = [
        "drwxrwxrwt  root root  .",
        "-rw-r--r--  root root  .backup-draft.env  <-- hidden!",
      ];
      caption = "ls -la reveals .backup-draft.env (starts with a dot). Plain ls hides it completely.";
    } else {
      lines = ["(no visible files)"];
      caption = "Plain ls /var/tmp looks empty! Toggle ls -la to reveal hidden dotfiles.";
    }
  } else if (isEtc) {
    boxCls = showAll ? "is-fail" : "";
    lines = showAll
      ? ["-rw-r--r--  root ops   secret-note.txt    <-- mode 644"]
      : ["secret-note.txt"];
    caption = showAll
      ? "ls -la shows root ops and -rw-r--r-- (644): the last r-- lets any local user read it."
      : "Plain ls only shows filenames. Toggle ls -la to inspect owners, groups, and permissions.";
  } else {
    boxCls = showAll ? "is-pass" : "";
    lines = showAll
      ? [
          "WARN  deploy-prep: draft in /var/tmp/.backup-draft.env",
          "ERROR security: probe 10.42.99.7 INCIDENT_ID=INC-4092",
          "WARN  audit: /etc/acme/secret-note.txt is mode 644",
        ]
      : ["-rw-r--r--  root root  onboarding.log     (20 lines)"];
    caption = showAll
      ? "grep -E 'WARN|ERROR' filters noisy logs down to the exact security clues in one command."
      : "Logs sit in /var/log/. Toggle grep WARN|ERROR to filter out routine INFO noise.";
  }

  return (
    <Card data-viz="shell-nav">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <CardTitle>Interactive filesystem &amp; log explorer</CardTitle>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Directory">
          <Button variant={isTmp ? "learn" : "outline"} size="sm" type="button" aria-pressed={isTmp} onClick={() => setDir("vartmp")}>
            /var/tmp
          </Button>
          <Button variant={isEtc ? "learn" : "outline"} size="sm" type="button" aria-pressed={isEtc} onClick={() => setDir("etcacme")}>
            /etc/acme
          </Button>
          <Button variant={isLog ? "learn" : "outline"} size="sm" type="button" aria-pressed={isLog} onClick={() => setDir("varlog")}>
            /var/log/acme
          </Button>
          <Button
            variant={showAll ? "safe" : "outline"}
            size="sm"
            type="button"
            aria-pressed={showAll}
            onClick={() => setShowAll((v) => !v)}
          >
            {isLog ? (showAll ? "✓ grep WARN|ERROR" : "Run grep WARN|ERROR") : showAll ? "✓ ls -la (all)" : "Switch to ls -la"}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-2.5">
        <svg className="viz-svg" viewBox="0 0 700 156" role="img" aria-label="Linux directory tree and live command output">
          <title>Linux filesystem tree and command output</title>
          <rect className="viz-panel-box" x={14} y={14} width={154} height={128} rx={8} />
          <text className="viz-label" x={28} y={36}>/ (root fs)</text>
          <path className="viz-edge" d="M 34,44 L 34,120 M 34,64 L 48,64 M 34,92 L 48,92 M 34,120 L 48,120" />
          <text className="viz-code" x={54} y={68}>{isTmp ? "> /var/tmp" : "  /var/tmp"}</text>
          <text className="viz-code" x={54} y={96}>{isEtc ? "> /etc/acme" : "  /etc/acme"}</text>
          <text className="viz-code" x={54} y={124}>{isLog ? "> /var/log/acme" : "  /var/log/acme"}</text>

          <path className="viz-edge viz-edge-flow viz-edge-learn" d={`M 168,${isTmp ? 64 : isEtc ? 92 : 120} L 214,78`} />

          <rect className={`viz-panel-box ${boxCls}`} x={218} y={14} width={468} height={128} rx={8} />
          <text className="viz-label" x={234} y={36}>$ {cmd}</text>
          {lines.map((ln, idx) => (
            <text className="viz-code" x={234} y={64 + idx * 24} key={idx}>
              {ln}
            </text>
          ))}
        </svg>

        <p className="text-xs leading-relaxed text-foreground">{caption}</p>
      </CardContent>
    </Card>
  );
}

// ---------- 3. Interactive SSH Drop-in & Reload Simulator -------------------

function SSHConfigVisual() {
  const [legacyRoot, setLegacyRoot] = useState(true);
  const [legacyPw, setLegacyPw] = useState(true);
  const [mainPw, setMainPw] = useState(true);
  const [liveRoot, setLiveRoot] = useState(true);
  const [livePw, setLivePw] = useState(true);

  const effRoot = legacyRoot;
  const effPw = legacyPw;
  const dirty = effRoot !== liveRoot || effPw !== livePw;
  const mainOverridden = mainPw !== legacyPw;
  const liveSecured = !liveRoot && !livePw;
  const liveMethods = livePw ? "publickey, password" : "publickey";

  const reload = () => {
    setLiveRoot(effRoot);
    setLivePw(effPw);
  };

  return (
    <Card data-viz="ssh-config">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <CardTitle>SSH config precedence &amp; reload simulator</CardTitle>
        <Button variant={dirty ? "role" : "outline"} size="sm" type="button" onClick={reload}>
          <RotateCw className="size-3.5" />
          Reload sshd (kill -HUP 1)
        </Button>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-2 rounded-md border border-border bg-muted p-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-mono text-[11px] font-bold text-foreground">
                1. /etc/ssh/sshd_config.d/00-legacy.conf
              </span>
              <Badge variant="learn">Read first</Badge>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <code className="font-mono">PermitRootLogin</code>
              <Button variant={legacyRoot ? "danger" : "safe"} size="sm" type="button" onClick={() => setLegacyRoot((v) => !v)}>
                {legacyRoot ? "yes" : "no"}
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <code className="font-mono">PasswordAuthentication</code>
              <Button variant={legacyPw ? "danger" : "safe"} size="sm" type="button" onClick={() => setLegacyPw((v) => !v)}>
                {legacyPw ? "yes" : "no"}
              </Button>
            </div>
          </div>

          <div className="space-y-2 rounded-md border border-border bg-muted p-3">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="font-mono text-[11px] font-bold text-foreground">
                2. /etc/ssh/sshd_config
              </span>
              <Badge variant={mainOverridden ? "draft" : "outline"}>
                {mainOverridden ? "Overridden by #1" : "Read second"}
              </Badge>
            </div>
            <div className="flex items-center justify-between gap-2 text-xs">
              <code className="font-mono">PasswordAuthentication</code>
              <Button variant="outline" size="sm" type="button" onClick={() => setMainPw((v) => !v)}>
                {mainPw ? "yes" : "no"}
              </Button>
            </div>
            <p className="text-[11px] leading-snug text-muted-foreground">
              Try changing this file while <code className="font-mono">00-legacy.conf</code> still
              says <code className="font-mono">yes</code>: OpenSSH keeps the first match it sees.
            </p>
          </div>
        </div>

        <svg className="viz-svg" viewBox="0 0 720 116" role="img" aria-label="Effective sshd config versus live running sshd process">
          <title>SSH config evaluation and live daemon state</title>
          <rect className="viz-panel-box" x={12} y={14} width={224} height={88} rx={8} />
          <text className="viz-label" x={26} y={36}>Disk: sshd -T</text>
          <text className="viz-code" x={26} y={58}>permitrootlogin {effRoot ? "yes" : "no"}</text>
          <text className="viz-code" x={26} y={78}>passwordauthentication {effPw ? "yes" : "no"}</text>

          <path className={`viz-edge ${dirty ? "viz-edge-blocked" : "viz-edge-flow viz-edge-learn"}`} d="M 236,58 L 284,58" />
          <text className="viz-sub" x={260} y={46} textAnchor="middle">{dirty ? "stale!" : "synced"}</text>

          <rect className={`viz-panel-box ${liveSecured ? "is-pass" : "is-fail"}`} x={288} y={14} width={228} height={88} rx={8} />
          <text className="viz-label" x={302} y={36}>Live sshd (PID 1)</text>
          <text className="viz-code" x={302} y={58}>root: {liveRoot ? "allowed" : "blocked"}</text>
          <text className="viz-code" x={302} y={78}>auth: {liveMethods}</text>

          <path className={`viz-edge ${liveSecured ? "viz-edge-flow viz-edge-pass" : "viz-edge-flow viz-edge-fail"}`} d="M 516,58 L 560,58" />

          <rect className={`viz-panel-box ${liveSecured ? "is-pass" : "is-fail"}`} x={564} y={14} width={144} height={88} rx={8} />
          <text className="viz-label" x={636} y={48} textAnchor="middle">{liveSecured ? "Secured" : "Vulnerable"}</text>
          <text className="viz-sub" x={636} y={70} textAnchor="middle">
            {liveSecured ? "Keys only" : livePw ? "Passwords open" : "Root open"}
          </text>
        </svg>

        <p className="text-xs leading-relaxed text-foreground">
          {dirty
            ? "Files on disk changed, but the running sshd process still uses the old config until you click Reload sshd."
            : liveSecured
              ? "Both root login and password auth are disabled on the live daemon. Key logins still work."
              : "Live sshd still accepts risky logins. Disable both in 00-legacy.conf and reload."}
        </p>
      </CardContent>
    </Card>
  );
}

// ---------- 4. Interactive Linux File Permissions (chmod) Lab ---------------

function fmtTriplet(v: number) {
  return `${v & 4 ? "r" : "-"}${v & 2 ? "w" : "-"}${v & 1 ? "x" : "-"}`;
}

function ChmodVisual() {
  const [owner, setOwner] = useState(6);
  const [group, setGroup] = useState(4);
  const [others, setOthers] = useState(4);

  const octal = `${owner}${group}${others}`;
  const sym = `-${fmtTriplet(owner)}${fmtTriplet(group)}${fmtTriplet(others)}`;
  const appCanRead = Boolean(group & 4);
  const othersCanRead = Boolean(others & 4);
  const secure = !othersCanRead;
  const working = appCanRead;
  const ideal = secure && working;

  const setPreset = (o: number, g: number, t: number) => {
    setOwner(o);
    setGroup(g);
    setOthers(t);
  };

  const rows = [
    { label: "Owner (root)", val: owner, toggle: (m: number) => setOwner((v) => v ^ m) },
    { label: "Group (app)", val: group, toggle: (m: number) => setGroup((v) => v ^ m) },
    { label: "Others (deploy)", val: others, toggle: (m: number) => setOthers((v) => v ^ m) },
  ];

  const bits = [
    { mask: 4, ch: "r", name: "read (4)" },
    { mask: 2, ch: "w", name: "write (2)" },
    { mask: 1, ch: "x", name: "exec (1)" },
  ];

  return (
    <Card data-viz="chmod">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <CardTitle>
          Permission simulator: <code className="font-mono font-medium">/etc/blueroom/secrets.env</code>
        </CardTitle>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Mode presets">
          <Button variant={octal === "644" ? "learn" : "outline"} size="sm" type="button" aria-pressed={octal === "644"} onClick={() => setPreset(6, 4, 4)}>
            644 (Vulnerable)
          </Button>
          <Button variant={octal === "640" ? "learn" : "outline"} size="sm" type="button" aria-pressed={octal === "640"} onClick={() => setPreset(6, 4, 0)}>
            640 (Safe)
          </Button>
          <Button variant={octal === "600" ? "learn" : "outline"} size="sm" type="button" aria-pressed={octal === "600"} onClick={() => setPreset(6, 0, 0)}>
            600 (Breaks app)
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
          {rows.map((row) => (
            <div className="space-y-2 rounded-md border border-border bg-muted p-2.5" key={row.label}>
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>{row.label}</span>
                <strong className="font-mono text-foreground">{row.val}</strong>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                {bits.map((b) => {
                  const active = Boolean(row.val & b.mask);
                  return (
                    <button
                      key={b.ch}
                      type="button"
                      aria-pressed={active}
                      title={b.name}
                      onClick={() => row.toggle(b.mask)}
                      className={cn(
                        "h-9 rounded-sm border font-mono text-sm font-bold transition-colors cursor-pointer",
                        active
                          ? "border-learn bg-learn text-on-accent"
                          : "border-border bg-card text-muted-foreground hover:bg-accent",
                      )}
                    >
                      {b.ch}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3 rounded-md border border-border bg-code-bg px-3 py-2 font-mono text-xs text-foreground">
          <span>{sym}</span>
          <span className="text-muted-foreground">|</span>
          <span>chmod {octal} /etc/blueroom/secrets.env</span>
        </div>

        <svg className="viz-svg" viewBox="0 0 680 124" role="img" aria-label="Who can read secrets.env at the selected file mode">
          <title>Access check for root, app, and deploy users</title>
          <rect className="viz-panel-box is-pass" x={14} y={10} width={232} height={30} rx={6} />
          <text className="viz-code" x={26} y={30}>root (owner) · read ok</text>

          <rect className={`viz-panel-box ${appCanRead ? "is-pass" : "is-fail"}`} x={14} y={47} width={232} height={30} rx={6} />
          <text className="viz-code" x={26} y={67}>app (group) · {appCanRead ? "read ok" : "DENIED!"}</text>

          <rect className={`viz-panel-box ${othersCanRead ? "is-fail" : "is-pass"}`} x={14} y={84} width={232} height={30} rx={6} />
          <text className="viz-code" x={26} y={104}>deploy (other) · {othersCanRead ? "LEAKED!" : "blocked"}</text>

          <path className="viz-edge viz-edge-flow viz-edge-pass" d="M 246,25 L 408,52" />
          <path className={`viz-edge ${appCanRead ? "viz-edge-flow viz-edge-pass" : "viz-edge-blocked"}`} d="M 246,62 L 408,62" />
          <path className={`viz-edge ${othersCanRead ? "viz-edge-flow viz-edge-fail" : "viz-edge-blocked"}`} d="M 246,99 L 408,72" />

          <rect className={`viz-panel-box ${ideal ? "is-pass" : "is-fail"}`} x={412} y={20} width={254} height={84} rx={8} />
          <text className="viz-label" x={428} y={45}>secrets.env ({octal})</text>
          <text className="viz-code" x={428} y={67}>svc-app-secrets: {working ? "PASS" : "FAIL"}</text>
          <text className="viz-code" x={428} y={87}>secrets-perms:   {secure ? "PASS" : "FAIL"}</text>
        </svg>

        <p className="text-xs leading-relaxed text-foreground">
          {ideal
            ? `Mode ${octal} keeps secrets readable by the app service while blocking deploy and all other unprivileged users.`
            : !working
              ? `Mode ${octal} locked out group app! Security without keeping the app working fails the service check.`
              : `Mode ${octal} leaves the 'others' read bit on, so any user on the server can read DB_PASSWORD.`}
        </p>
      </CardContent>
    </Card>
  );
}

// ---------- 5. Animated 2D Attack vs Defense Symmetry Pipeline --------------

function AttackChainVisual() {
  const [noPw, setNoPw] = useState(false);
  const [limitSudo, setLimitSudo] = useState(false);
  const [fixSecrets, setFixSecrets] = useState(false);

  const stage2Open = !noPw;
  const stage3Open = stage2Open;
  const stage4Open = stage3Open && !limitSudo;
  const secretsExposed = stage3Open && !fixSecrets;
  const allHardened = noPw && limitSudo && fixSecrets;

  const statusText = allHardened
    ? "Defense in depth complete: SSH brute-force is blocked at the door, secrets are protected, and even a leaked CI key cannot escalate to root."
    : noPw && !limitSudo
      ? "Initial SSH brute-force is blocked, but if CI's deploy key ever leaks, sudo NOPASSWD: ALL still hands over root!"
      : !noPw && limitSudo
        ? "Root escalation via sudo is closed, but the attacker can still brute-force deploy's password and capture deploy's flag."
        : "Every link in the chain is open: an attacker on workstation can spray deploy's password, read secrets.env, and escalate to root.";

  return (
    <Card data-viz="attack-chain">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <CardTitle>Attack chain vs. defender controls</CardTitle>
        <Badge variant={allHardened ? "pass" : "draft"}>
          {allHardened ? "All links hardened" : "Click defenses below"}
        </Badge>
      </CardHeader>

      <CardContent className="space-y-3">
        <svg className="viz-svg" viewBox="0 0 680 164" role="img" aria-label="Four-stage attack chain and where defender controls block it">
          <title>Attack chain symmetry with defender controls</title>
          <path className="viz-edge viz-edge-flow viz-edge-attacker" d="M 142,68 L 184,68" />
          <path className={`viz-edge ${stage2Open ? "viz-edge-flow viz-edge-attacker" : "viz-edge-blocked"}`} d="M 304,68 L 346,68" />
          <path className={`viz-edge ${stage4Open ? "viz-edge-flow viz-edge-attacker" : "viz-edge-blocked"}`} d="M 466,68 L 508,68" />

          <rect className="viz-panel-box is-attacker" x={22} y={26} width={120} height={84} rx={8} />
          <text className="viz-label" x={82} y={54} textAnchor="middle">1. Recon</text>
          <text className="viz-sub" x={82} y={74} textAnchor="middle">nmap · ssh -v</text>
          <text className="viz-sub" x={82} y={92} textAnchor="middle">port 22 open</text>

          <rect className={`viz-panel-box ${noPw ? "is-pass" : "is-attacker"}`} x={184} y={26} width={120} height={84} rx={8} />
          <text className="viz-label" x={244} y={54} textAnchor="middle">2. SSH Login</text>
          <text className="viz-sub" x={244} y={74} textAnchor="middle">hydra -&gt; deploy</text>
          <text className="viz-sub" x={244} y={92} textAnchor="middle">{noPw ? "BLOCKED" : "Flag 1 (100pt)"}</text>

          <rect className={`viz-panel-box ${fixSecrets ? "is-pass" : stage3Open ? "is-attacker" : ""}`} x={346} y={26} width={120} height={84} rx={8} />
          <text className="viz-label" x={406} y={54} textAnchor="middle">3. Enumerate</text>
          <text className="viz-sub" x={406} y={74} textAnchor="middle">sudo -l · /etc</text>
          <text className="viz-sub" x={406} y={92} textAnchor="middle">
            {fixSecrets ? "secrets safe" : secretsExposed ? "secrets leaked" : "secrets 644"}
          </text>

          <rect className={`viz-panel-box ${limitSudo ? "is-pass" : stage4Open ? "is-attacker" : ""}`} x={508} y={26} width={150} height={84} rx={8} />
          <text className="viz-label" x={583} y={54} textAnchor="middle">4. Root Escalation</text>
          <text className="viz-sub" x={583} y={74} textAnchor="middle">sudo cat /root/flag</text>
          <text className="viz-sub" x={583} y={92} textAnchor="middle">
            {limitSudo ? "BLOCKED" : stage4Open ? "Flag 2 (200pt)" : "still risky (CI)"}
          </text>

          {noPw && (
            <>
              <circle className="viz-badge-bg is-pass" cx={244} cy={26} r={11} />
              <path className="viz-badge-icon" d="M 239,26 L 243,30 L 249,22" />
            </>
          )}
          {fixSecrets && (
            <>
              <circle className="viz-badge-bg is-pass" cx={406} cy={26} r={11} />
              <path className="viz-badge-icon" d="M 401,26 L 405,30 L 411,22" />
            </>
          )}
          {limitSudo && (
            <>
              <circle className="viz-badge-bg is-pass" cx={583} cy={26} r={11} />
              <path className="viz-badge-icon" d="M 578,26 L 582,30 L 588,22" />
            </>
          )}

          <text className="viz-sub" x={340} y={144} textAnchor="middle">
            Every attacker step maps to a defender check
          </text>
        </svg>

        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Defender controls">
          <Button variant={noPw ? "safe" : "outline"} size="sm" type="button" aria-pressed={noPw} onClick={() => setNoPw((v) => !v)}>
            {noPw ? "✓ " : ""}Disable SSH passwords
          </Button>
          <Button variant={fixSecrets ? "safe" : "outline"} size="sm" type="button" aria-pressed={fixSecrets} onClick={() => setFixSecrets((v) => !v)}>
            {fixSecrets ? "✓ " : ""}chmod 640 secrets.env
          </Button>
          <Button variant={limitSudo ? "safe" : "outline"} size="sm" type="button" aria-pressed={limitSudo} onClick={() => setLimitSudo((v) => !v)}>
            {limitSudo ? "✓ " : ""}Limit deploy sudo
          </Button>
        </div>

        <p className="text-xs leading-relaxed text-foreground">{statusText}</p>
      </CardContent>
    </Card>
  );
}

// ---------- 6. Interactive SQLite & jq Financial Forensics Lab --------------

type SqlJqTool = "sql" | "jq";
type SqlStep = "all" | "under10k" | "groupby";
type JqStep = "all" | "offshore" | "ip";

function SqlJqVisual() {
  const [tool, setTool] = useState<SqlJqTool>("sql");
  const [sqlStep, setSqlStep] = useState<SqlStep>("under10k");
  const [jqStep, setJqStep] = useState<JqStep>("offshore");

  const isSql = tool === "sql";

  let queryText = "";
  let rows: string[] = [];
  let resultCls = "";
  let caption = "";

  if (isSql) {
    if (sqlStep === "all") {
      queryText = "SELECT from_account, to_account, amount FROM transfers;";
      rows = [
        "ACC-1002 -> ACC-1003  $4,200   (payroll)",
        "ACC-2040 -> ACC-1005  $22,500  (rack lease)",
        "ACC-7741 -> ACC-9002  $9,650   (retainer A1)",
        "... 17 more rows ...",
      ];
      caption = "All transfers look noisy at first glance. Try filtering for transfers just under $10,000.";
    } else if (sqlStep === "under10k") {
      queryText = "SELECT from_account, to_account, amount FROM transfers WHERE amount BETWEEN 9000 AND 9999;";
      rows = [
        "ACC-7741 -> ACC-9002  $9,650  (01:02Z)",
        "ACC-7741 -> ACC-9002  $9,800  (01:08Z)",
        "ACC-7741 -> ACC-9002  $9,450  (01:15Z)",
        "ACC-7741 -> ACC-9002  $9,900  (01:22Z) + $9,750",
      ];
      resultCls = "is-fail";
      caption = "Classic structuring (smurfing): 5 rapid transfers under the $10,000 AML reporting threshold from ACC-7741!";
    } else {
      queryText = "GROUP BY from_account, to_account HAVING COUNT(*) >= 4 JOIN shell_companies";
      rows = [
        "account: ACC-7741 (Viktor Kovac)",
        "shell:   Kestrel Maritime Ltd (BVI)",
        "count:   5 splits  |  total: $48,550",
      ];
      resultCls = "is-pass";
      caption = "GROUP BY + HAVING + JOIN pinpoints both the suspect account and the receiving BVI shell company in one query.";
    }
  } else {
    if (jqStep === "all") {
      queryText = "jq '.' /var/log/ledger/wire-api.jsonl";
      rows = [
        '{"event":"api_login","user":"svc-payroll","ip":"10.10.4.12"}',
        '{"event":"wire_settled","tx_id":"TX-9001","amount":4200}',
        '{"event":"offshore_settlement","tx_id":"TX-9047",...}',
      ];
      caption = "JSONL stores one JSON object per line. Filter with select(...) to isolate suspicious events.";
    } else if (jqStep === "offshore") {
      queryText = "jq 'select(.event == \"offshore_settlement\")' wire-api.jsonl";
      rows = [
        'tx_id:       "TX-9047"  ($48,200)',
        'operator_ip: "198.51.100.44" (manual_override)',
        'debug_token: "BR{...}"  <-- leaked in JSON!',
      ];
      resultCls = "is-fail";
      caption = "Filtering on .event == \"offshore_settlement\" immediately surfaces the off-hours override IP and leaked debug_token.";
    } else {
      queryText = "jq -r 'select(.event == \"offshore_settlement\") | .operator_ip' wire-api.jsonl";
      rows = ["198.51.100.44"];
      resultCls = "is-pass";
      caption = "Piping to | .operator_ip with -r outputs the clean raw IP string, ready for scripts or findings.json.";
    }
  }

  return (
    <Card data-viz="sql-jq">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-2 space-y-0 pb-3">
        <CardTitle>Interactive SQL &amp; jq forensics pipeline</CardTitle>
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Tool selector">
          <Button variant={isSql ? "learn" : "outline"} size="sm" type="button" aria-pressed={isSql} onClick={() => setTool("sql")}>
            SQLite (SQL)
          </Button>
          <Button variant={!isSql ? "learn" : "outline"} size="sm" type="button" aria-pressed={!isSql} onClick={() => setTool("jq")}>
            jq (JSONL)
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter step">
          {isSql ? (
            <>
              <Button variant={sqlStep === "all" ? "learn" : "outline"} size="sm" type="button" onClick={() => setSqlStep("all")}>
                1. All rows
              </Button>
              <Button variant={sqlStep === "under10k" ? "danger" : "outline"} size="sm" type="button" onClick={() => setSqlStep("under10k")}>
                2. WHERE amount &lt; 10000
              </Button>
              <Button variant={sqlStep === "groupby" ? "safe" : "outline"} size="sm" type="button" onClick={() => setSqlStep("groupby")}>
                3. GROUP BY + JOIN
              </Button>
            </>
          ) : (
            <>
              <Button variant={jqStep === "all" ? "learn" : "outline"} size="sm" type="button" onClick={() => setJqStep("all")}>
                1. Raw JSONL
              </Button>
              <Button variant={jqStep === "offshore" ? "danger" : "outline"} size="sm" type="button" onClick={() => setJqStep("offshore")}>
                2. select(offshore)
              </Button>
              <Button variant={jqStep === "ip" ? "safe" : "outline"} size="sm" type="button" onClick={() => setJqStep("ip")}>
                3. | .operator_ip
              </Button>
            </>
          )}
        </div>

        <svg className="viz-svg" viewBox="0 0 700 162" role="img" aria-label="SQL and jq data filtering pipeline">
          <title>Financial forensics SQL and jq data pipeline</title>
          <rect className="viz-panel-box" x={12} y={18} width={156} height={126} rx={8} />
          <text className="viz-label" x={26} y={40}>{isSql ? "transactions.db" : "wire-api.jsonl"}</text>
          <text className="viz-code" x={26} y={64}>{isSql ? "accounts (9)" : "17 JSON lines"}</text>
          <text className="viz-code" x={26} y={86}>{isSql ? "shell_cos (3)" : "login / wire"}</text>
          <text className="viz-code" x={26} y={108}>{isSql ? "transfers (20)" : "offshore_wire"}</text>

          <path className="viz-edge viz-edge-flow viz-edge-learn" d="M 168,81 L 214,81" />

          <rect className={`viz-panel-box ${resultCls}`} x={218} y={14} width={470} height={134} rx={8} />
          <text className="viz-label" x={232} y={36}>{isSql ? "SQL:" : "jq:"} {queryText.slice(0, 56)}{queryText.length > 56 ? "…" : ""}</text>
          {rows.map((r, i) => (
            <text className="viz-code" x={232} y={62 + i * 22} key={i}>
              {r}
            </text>
          ))}
        </svg>

        <p className="text-xs leading-relaxed text-foreground">{caption}</p>
      </CardContent>
    </Card>
  );
}

export function LessonVisual({ kind }: { kind?: string }) {
  switch (kind) {
    case "topology":
      return <TopologyVisual />;
    case "shell-nav":
      return <ShellNavVisual />;
    case "ssh-config":
      return <SSHConfigVisual />;
    case "chmod":
      return <ChmodVisual />;
    case "attack-chain":
      return <AttackChainVisual />;
    case "sql-jq":
      return <SqlJqVisual />;
    default:
      return null;
  }
}
