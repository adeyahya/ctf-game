// Interactive 2D / isometric SVG visualizations for Blue Room's optional
// pre-level courses. Every colour, stroke and animation duration comes from
// tokens.css via CSS classes so light/dark mode and reduced-motion work cleanly.

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

// Stateful interactive visual stores (kept in memory while browsing lessons).
const vizState = {
  topology: { mode: "defender", node: "jump" },
  shell: { dir: "vartmp", showAll: false },
  ssh: {
    legacyRoot: true,
    legacyPw: true,
    mainPw: true,
    liveRoot: true,
    livePw: true,
  },
  chmod: { owner: 6, group: 4, others: 4 },
  chain: { noPw: false, limitSudo: false, fixSecrets: false },
};

// Isometric 3D-like prism helper centred at (cx, cy) with half-width w, half-depth d, height h.
function isoBox(cx, cy, w, d, h, cls, attrs = "") {
  const top = `${cx},${cy - d} ${cx + w},${cy} ${cx},${cy + d} ${cx - w},${cy}`;
  const left = `${cx - w},${cy} ${cx},${cy + d} ${cx},${cy + d + h} ${cx - w},${cy + h}`;
  const right = `${cx + w},${cy} ${cx},${cy + d} ${cx},${cy + d + h} ${cx + w},${cy + h}`;
  return `<g class="iso-node ${cls}" ${attrs}>
    <polygon class="iso-left" points="${left}"/>
    <polygon class="iso-right" points="${right}"/>
    <polygon class="iso-top" points="${top}"/>
  </g>`;
}

// ---------- 1. Isometric Lab Network Topology -------------------------------

const TOPO_INFO = {
  laptop: "Your machine (127.0.0.1). You connect with your normal SSH client using -J (ProxyJump).",
  jump: "Jump bastion (127.0.0.1:2201). Sits on both entry and lab networks, has no shell, and only forwards to the active role's entry service.",
  workstation: "Attacker workstation (player@workstation). Isolated inside the lab network with nmap, hydra, sshpass and /usr/share/wordlists/ preinstalled.",
  target: "Target server (admin / deploy / app). Isolated inside the lab network with no published ports and no internet access.",
  internet: "Public internet & your LAN. Unreachable from inside the lab because the lab network is configured with internal: true.",
};

function renderTopology() {
  const { mode, node } = vizState.topology;
  const isDef = mode === "defender";
  const isAtk = mode === "attacker";
  const isEgress = mode === "egress";

  const laptopCls = node === "laptop" ? "is-selected" : "";
  const jumpCls = `${node === "jump" ? "is-selected" : ""} ${isDef ? "is-defender" : isAtk ? "is-attacker" : ""}`;
  const wsCls = `${node === "workstation" ? "is-selected" : ""} ${isAtk ? "is-attacker" : isEgress ? "is-fail" : ""}`;
  const tgtCls = `${node === "target" ? "is-selected" : ""} ${isDef ? "is-defender" : isAtk ? "is-attacker" : ""}`;
  const netCls = `${node === "internet" ? "is-selected" : ""} ${isEgress ? "is-fail" : ""}`;

  const flowLaptopJump = isDef ? "viz-edge-flow viz-edge-defender" : isAtk ? "viz-edge-flow viz-edge-attacker" : "viz-edge-muted";
  const flowJumpTarget = isDef ? "viz-edge-flow viz-edge-defender" : isAtk ? "viz-edge-blocked" : "viz-edge-muted";
  const flowJumpWs = isAtk ? "viz-edge-flow viz-edge-attacker" : isDef ? "viz-edge-blocked" : "viz-edge-muted";
  const flowWsTarget = isAtk ? "viz-edge-flow viz-edge-attacker" : "viz-edge-muted";
  const flowEgress = isEgress ? "viz-edge-flow viz-edge-fail" : "viz-edge-blocked";

  const modeCaption = isDef
    ? "Defender flow: ssh -J jump@127.0.0.1:2201 admin@target. Jump permits target:22 only."
    : isAtk
      ? "Attacker flow: ssh -J jump@127.0.0.1:2201 player@workstation, then attack target over lab. Direct jump -> target is blocked."
      : "Egress blocked: lab has internal: true (no default gateway), so neither workstation nor target can reach the internet.";

  return `<div class="viz-card" data-viz="topology">
    <div class="viz-head">
      <span class="viz-title">Interactive lab topology</span>
      <div class="viz-controls" role="group" aria-label="Traffic mode">
        <button class="viz-pill" type="button" data-viz-action="topo-mode" data-val="defender" aria-pressed="${isDef}">Defender SSH</button>
        <button class="viz-pill" type="button" data-viz-action="topo-mode" data-val="attacker" aria-pressed="${isAtk}">Attacker SSH</button>
        <button class="viz-pill" type="button" data-viz-action="topo-mode" data-val="egress" aria-pressed="${isEgress}">Internet egress</button>
      </div>
    </div>
    <svg class="viz-svg" viewBox="0 0 680 304" role="img" aria-label="Isometric diagram of the isolated Blue Room lab network">
      <title>Blue Room isolated lab network topology</title>
      <!-- Internal lab isometric enclosure -->
      <polygon class="viz-zone" points="286,28 552,28 552,276 286,276"/>
      <text class="viz-zone-label" x="300" y="48">INTERNAL LAB (internal: true)</text>

      <!-- Connections -->
      <path class="viz-edge ${flowLaptopJump}" d="M 102,150 L 200,150"/>
      <path class="viz-edge ${flowJumpWs}" d="M 262,136 L 364,92"/>
      <path class="viz-edge ${flowJumpTarget}" d="M 262,164 L 364,202"/>
      <path class="viz-edge ${flowWsTarget}" d="M 412,146 L 412,174"/>
      <path class="viz-edge ${flowEgress}" d="M 454,88 L 542,88"/>
      <path class="viz-edge viz-edge-muted" d="M 562,88 L 594,88"/>

      <!-- Firewall wall marker on lab boundary -->
      <line class="viz-wall ${isEgress ? "is-alert" : ""}" x1="552" y1="60" x2="552" y2="116"/>
      <circle class="viz-badge-bg ${isEgress ? "is-fail" : ""}" cx="552" cy="88" r="10"/>
      <path class="viz-badge-icon" d="M 548,84 L 556,92 M 556,84 L 548,92"/>

      <!-- Blocked indicator on inactive jump edge -->
      ${isAtk ? `<circle class="viz-badge-bg is-fail" cx="312" cy="183" r="9"/><path class="viz-badge-icon" d="M 308,179 L 316,187 M 316,179 L 308,187"/>` : ""}
      ${isDef ? `<circle class="viz-badge-bg is-fail" cx="312" cy="114" r="9"/><path class="viz-badge-icon" d="M 308,110 L 316,118 M 316,110 L 308,118"/>` : ""}

      <!-- Nodes (clickable) -->
      ${isoBox(70, 144, 34, 18, 22, laptopCls, 'tabindex="0" role="button" data-viz-action="topo-node" data-val="laptop" aria-label="Inspect your laptop"')}
      <text class="viz-label" x="70" y="202" text-anchor="middle">Your laptop</text>
      <text class="viz-sub" x="70" y="217" text-anchor="middle">127.0.0.1</text>

      ${isoBox(232, 144, 34, 18, 22, jumpCls, 'tabindex="0" role="button" data-viz-action="topo-node" data-val="jump" aria-label="Inspect jump bastion"')}
      <text class="viz-label" x="232" y="202" text-anchor="middle">jump</text>
      <text class="viz-sub" x="232" y="217" text-anchor="middle">:2201 bastion</text>

      ${isoBox(412, 82, 42, 18, 20, wsCls, 'tabindex="0" role="button" data-viz-action="topo-node" data-val="workstation" aria-label="Inspect workstation"')}
      <text class="viz-label" x="412" y="85" text-anchor="middle">workstation</text>
      <text class="viz-sub" x="412" y="138" text-anchor="middle">player · nmap · hydra</text>

      ${isoBox(412, 198, 42, 18, 20, tgtCls, 'tabindex="0" role="button" data-viz-action="topo-node" data-val="target" aria-label="Inspect target server"')}
      <text class="viz-label" x="412" y="201" text-anchor="middle">target</text>
      <text class="viz-sub" x="412" y="254" text-anchor="middle">admin · deploy · sshd</text>

      ${isoBox(624, 82, 30, 16, 18, netCls, 'tabindex="0" role="button" data-viz-action="topo-node" data-val="internet" aria-label="Inspect internet"')}
      <text class="viz-label" x="624" y="134" text-anchor="middle">Internet</text>
      <text class="viz-sub" x="624" y="149" text-anchor="middle">blocked</text>
    </svg>
    <p class="viz-caption"><strong>Flow:</strong> ${esc(modeCaption)}</p>
    <p class="viz-caption viz-caption-sub"><strong>Selected node (${esc(node)}):</strong> ${esc(TOPO_INFO[node])}</p>
  </div>`;
}

// ---------- 2. Interactive SSH Drop-in & Reload Simulator -------------------

function renderSSHConfig() {
  const s = vizState.ssh;
  // First-match-wins: 00-legacy.conf is included before sshd_config directives.
  const effRoot = s.legacyRoot;
  const effPw = s.legacyPw; // 00-legacy.conf sets PasswordAuthentication, so it overrides main!
  const dirty = effRoot !== s.liveRoot || effPw !== s.livePw;
  const mainOverridden = s.mainPw !== s.legacyPw;

  const liveSecured = !s.liveRoot && !s.livePw;
  const liveMethods = s.livePw ? "publickey, password" : "publickey";

  return `<div class="viz-card" data-viz="ssh-config">
    <div class="viz-head">
      <span class="viz-title">SSH config precedence & reload simulator</span>
      <div class="viz-controls">
        <button class="btn btn-sm ${dirty ? "btn-primary" : ""}" type="button" data-viz-action="ssh-reload">
          Reload sshd (kill -HUP 1)
        </button>
      </div>
    </div>

    <div class="sim-grid">
      <div class="sim-box">
        <div class="sim-box-head">
          <span class="sim-file">1. /etc/ssh/sshd_config.d/00-legacy.conf</span>
          <span class="badge badge-learn">Read first</span>
        </div>
        <div class="sim-row">
          <code>PermitRootLogin</code>
          <button class="viz-pill ${s.legacyRoot ? "is-danger" : "is-safe"}" type="button" data-viz-action="ssh-toggle" data-val="legacyRoot">
            ${s.legacyRoot ? "yes" : "no"}
          </button>
        </div>
        <div class="sim-row">
          <code>PasswordAuthentication</code>
          <button class="viz-pill ${s.legacyPw ? "is-danger" : "is-safe"}" type="button" data-viz-action="ssh-toggle" data-val="legacyPw">
            ${s.legacyPw ? "yes" : "no"}
          </button>
        </div>
      </div>

      <div class="sim-box">
        <div class="sim-box-head">
          <span class="sim-file">2. /etc/ssh/sshd_config</span>
          <span class="badge ${mainOverridden ? "badge-draft" : ""}">${mainOverridden ? "Overridden by #1" : "Read second"}</span>
        </div>
        <div class="sim-row">
          <code>PasswordAuthentication</code>
          <button class="viz-pill" type="button" data-viz-action="ssh-toggle" data-val="mainPw">
            ${s.mainPw ? "yes" : "no"}
          </button>
        </div>
        <p class="viz-note">Try changing this file while <code>00-legacy.conf</code> still says <code>yes</code>: OpenSSH keeps the first match it sees.</p>
      </div>
    </div>

    <svg class="viz-svg viz-svg-compact" viewBox="0 0 720 116" role="img" aria-label="Effective sshd config versus live running sshd process">
      <title>SSH config evaluation and live daemon state</title>
      <!-- Disk effective box -->
      <rect class="viz-panel-box" x="12" y="14" width="224" height="88" rx="8"/>
      <text class="viz-label" x="26" y="36">Disk: sshd -T</text>
      <text class="viz-code" x="26" y="58">permitrootlogin ${effRoot ? "yes" : "no"}</text>
      <text class="viz-code" x="26" y="78">passwordauthentication ${effPw ? "yes" : "no"}</text>

      <!-- Arrow to live daemon -->
      <path class="viz-edge ${dirty ? "viz-edge-blocked" : "viz-edge-flow viz-edge-learn"}" d="M 236,58 L 284,58"/>
      <text class="viz-sub" x="260" y="46" text-anchor="middle">${dirty ? "stale!" : "synced"}</text>

      <!-- Live sshd box -->
      <rect class="viz-panel-box ${liveSecured ? "is-pass" : "is-fail"}" x="288" y="14" width="228" height="88" rx="8"/>
      <text class="viz-label" x="302" y="36">Live sshd (PID 1)</text>
      <text class="viz-code" x="302" y="58">root: ${s.liveRoot ? "allowed" : "blocked"}</text>
      <text class="viz-code" x="302" y="78">auth: ${liveMethods}</text>

      <!-- Arrow to live probe -->
      <path class="viz-edge ${liveSecured ? "viz-edge-flow viz-edge-pass" : "viz-edge-flow viz-edge-fail"}" d="M 516,58 L 560,58"/>

      <!-- Verdict box -->
      <rect class="viz-panel-box ${liveSecured ? "is-pass" : "is-fail"}" x="564" y="14" width="144" height="88" rx="8"/>
      <text class="viz-label" x="636" y="48" text-anchor="middle">${liveSecured ? "Secured" : "Vulnerable"}</text>
      <text class="viz-sub" x="636" y="70" text-anchor="middle">${liveSecured ? "Keys only" : s.livePw ? "Passwords open" : "Root open"}</text>
    </svg>

    <p class="viz-caption">${
      dirty
        ? "Files on disk changed, but the running sshd process still uses the old config until you click Reload sshd."
        : liveSecured
          ? "Both root login and password auth are disabled on the live daemon. Key logins still work."
          : "Live sshd still accepts risky logins. Disable both in 00-legacy.conf and reload."
    }</p>
  </div>`;
}

// ---------- 3. Interactive Linux File Permissions (chmod) Lab ---------------

function fmtTriplet(v) {
  return `${v & 4 ? "r" : "-"}${v & 2 ? "w" : "-"}${v & 1 ? "x" : "-"}`;
}

function renderChmod() {
  const { owner, group, others } = vizState.chmod;
  const octal = `${owner}${group}${others}`;
  const sym = `-${fmtTriplet(owner)}${fmtTriplet(group)}${fmtTriplet(others)}`;

  const appCanRead = Boolean(group & 4);
  const othersCanRead = Boolean(others & 4);
  const secure = !othersCanRead;
  const working = appCanRead;
  const ideal = secure && working;

  const groupRow = (key, label, val) => {
    const bits = [
      { mask: 4, ch: "r", name: "read (4)" },
      { mask: 2, ch: "w", name: "write (2)" },
      { mask: 1, ch: "x", name: "exec (1)" },
    ];
    return `<div class="perm-col">
      <span class="perm-who">${label} <strong class="perm-num">${val}</strong></span>
      <div class="perm-bits">
        ${bits
          .map(
            (b) => `<button class="perm-bit" type="button" data-viz-action="chmod-bit" data-val="${key}:${b.mask}" aria-pressed="${Boolean(val & b.mask)}" title="${b.name}">${b.ch}</button>`,
          )
          .join("")}
      </div>
    </div>`;
  };

  return `<div class="viz-card" data-viz="chmod">
    <div class="viz-head">
      <span class="viz-title">Permission simulator: <code>/etc/blueroom/secrets.env</code> (<code>root:app</code>)</span>
      <div class="viz-controls" role="group" aria-label="Mode presets">
        <button class="viz-pill" type="button" data-viz-action="chmod-preset" data-val="644" aria-pressed="${octal === "644"}">644 (Vulnerable)</button>
        <button class="viz-pill" type="button" data-viz-action="chmod-preset" data-val="640" aria-pressed="${octal === "640"}">640 (Safe)</button>
        <button class="viz-pill" type="button" data-viz-action="chmod-preset" data-val="600" aria-pressed="${octal === "600"}">600 (Breaks app)</button>
      </div>
    </div>

    <div class="perm-matrix">
      ${groupRow("owner", "Owner (root)", owner)}
      ${groupRow("group", "Group (app)", group)}
      ${groupRow("others", "Others (deploy)", others)}
    </div>

    <div class="perm-readout">
      <code>${sym}</code>
      <code>chmod ${octal} /etc/blueroom/secrets.env</code>
    </div>

    <svg class="viz-svg viz-svg-compact" viewBox="0 0 680 124" role="img" aria-label="Who can read secrets.env at the selected file mode">
      <title>Access check for root, app, and deploy users</title>
      <!-- Actors on left -->
      <rect class="viz-panel-box is-pass" x="14" y="10" width="232" height="30" rx="6"/>
      <text class="viz-code" x="26" y="30">root (owner) · read ok</text>

      <rect class="viz-panel-box ${appCanRead ? "is-pass" : "is-fail"}" x="14" y="47" width="232" height="30" rx="6"/>
      <text class="viz-code" x="26" y="67">app (group) · ${appCanRead ? "read ok" : "DENIED!"}</text>

      <rect class="viz-panel-box ${othersCanRead ? "is-fail" : "is-pass"}" x="14" y="84" width="232" height="30" rx="6"/>
      <text class="viz-code" x="26" y="104">deploy (other) · ${othersCanRead ? "LEAKED!" : "blocked"}</text>

      <!-- Flow lines -->
      <path class="viz-edge viz-edge-flow viz-edge-pass" d="M 246,25 L 408,52"/>
      <path class="viz-edge ${appCanRead ? "viz-edge-flow viz-edge-pass" : "viz-edge-blocked"}" d="M 246,62 L 408,62"/>
      <path class="viz-edge ${othersCanRead ? "viz-edge-flow viz-edge-fail" : "viz-edge-blocked"}" d="M 246,99 L 408,72"/>

      <!-- File box on right -->
      <rect class="viz-panel-box ${ideal ? "is-pass" : "is-fail"}" x="412" y="20" width="254" height="84" rx="8"/>
      <text class="viz-label" x="428" y="45">secrets.env (${octal})</text>
      <text class="viz-code" x="428" y="67">svc-app-secrets: ${working ? "PASS" : "FAIL"}</text>
      <text class="viz-code" x="428" y="87">secrets-perms:   ${secure ? "PASS" : "FAIL"}</text>
    </svg>

    <p class="viz-caption">${
      ideal
        ? `Mode ${octal} keeps secrets readable by the app service while blocking deploy and all other unprivileged users.`
        : !working
          ? `Mode ${octal} locked out group app! Security without keeping the app working fails the service check.`
          : `Mode ${octal} leaves the 'others' read bit on, so any user on the server can read DB_PASSWORD.`
    }</p>
  </div>`;
}

// ---------- 4. Animated 2D Attack vs Defense Symmetry Pipeline --------------

function renderAttackChain() {
  const { noPw, limitSudo, fixSecrets } = vizState.chain;

  const stage2Open = !noPw;
  const stage3Open = stage2Open;
  const stage4Open = stage3Open && !limitSudo;
  const secretsExposed = stage3Open && !fixSecrets;

  const statusText = noPw && limitSudo && fixSecrets
    ? "Defense in depth complete: SSH brute-force is blocked at the door, secrets are protected, and even a leaked CI key cannot escalate to root."
    : noPw && !limitSudo
      ? "Initial SSH brute-force is blocked, but if CI's deploy key ever leaks, sudo NOPASSWD: ALL still hands over root!"
      : !noPw && limitSudo
        ? "Root escalation via sudo is closed, but the attacker can still brute-force deploy's password and capture deploy's flag."
        : "Every link in the chain is open: an attacker on workstation can spray deploy's password, read secrets.env, and escalate to root.";

  return `<div class="viz-card" data-viz="attack-chain">
    <div class="viz-head">
      <span class="viz-title">Attack chain vs. defender controls</span>
      <span class="badge ${noPw && limitSudo && fixSecrets ? "badge-done" : "badge-draft"}">
        ${noPw && limitSudo && fixSecrets ? "All links hardened" : "Click defenses below"}
      </span>
    </div>

    <svg class="viz-svg" viewBox="0 0 680 164" role="img" aria-label="Four-stage attack chain and where defender controls block it">
      <title>Attack chain symmetry with defender controls</title>

      <!-- Connectors -->
      <path class="viz-edge viz-edge-flow viz-edge-attacker" d="M 142,68 L 184,68"/>
      <path class="viz-edge ${stage2Open ? "viz-edge-flow viz-edge-attacker" : "viz-edge-blocked"}" d="M 304,68 L 346,68"/>
      <path class="viz-edge ${stage4Open ? "viz-edge-flow viz-edge-attacker" : "viz-edge-blocked"}" d="M 466,68 L 508,68"/>

      <!-- Stage 1: Recon -->
      <rect class="viz-panel-box is-attacker" x="22" y="26" width="120" height="84" rx="8"/>
      <text class="viz-label" x="82" y="54" text-anchor="middle">1. Recon</text>
      <text class="viz-sub" x="82" y="74" text-anchor="middle">nmap · ssh -v</text>
      <text class="viz-sub" x="82" y="92" text-anchor="middle">port 22 open</text>

      <!-- Stage 2: Initial Access -->
      <rect class="viz-panel-box ${noPw ? "is-pass" : "is-attacker"}" x="184" y="26" width="120" height="84" rx="8"/>
      <text class="viz-label" x="244" y="54" text-anchor="middle">2. SSH Login</text>
      <text class="viz-sub" x="244" y="74" text-anchor="middle">hydra -> deploy</text>
      <text class="viz-sub" x="244" y="92" text-anchor="middle">${noPw ? "BLOCKED" : "Flag 1 (100pt)"}</text>

      <!-- Stage 3: Enumeration -->
      <rect class="viz-panel-box ${fixSecrets ? "is-pass" : stage3Open ? "is-attacker" : ""}" x="346" y="26" width="120" height="84" rx="8"/>
      <text class="viz-label" x="406" y="54" text-anchor="middle">3. Enumerate</text>
      <text class="viz-sub" x="406" y="74" text-anchor="middle">sudo -l · /etc</text>
      <text class="viz-sub" x="406" y="92" text-anchor="middle">${fixSecrets ? "secrets safe" : secretsExposed ? "secrets leaked" : "secrets 644"}</text>

      <!-- Stage 4: Root PrivEsc -->
      <rect class="viz-panel-box ${limitSudo ? "is-pass" : stage4Open ? "is-attacker" : ""}" x="508" y="26" width="150" height="84" rx="8"/>
      <text class="viz-label" x="583" y="54" text-anchor="middle">4. Root Escalation</text>
      <text class="viz-sub" x="583" y="74" text-anchor="middle">sudo cat /root/flag</text>
      <text class="viz-sub" x="583" y="92" text-anchor="middle">${limitSudo ? "BLOCKED" : stage4Open ? "Flag 2 (200pt)" : "still risky (CI)"}</text>

      <!-- Shield badges when blocked -->
      ${noPw ? `<circle class="viz-badge-bg is-pass" cx="244" cy="26" r="11"/><path class="viz-badge-icon" d="M 239,26 L 243,30 L 249,22"/>` : ""}
      ${fixSecrets ? `<circle class="viz-badge-bg is-pass" cx="406" cy="26" r="11"/><path class="viz-badge-icon" d="M 401,26 L 405,30 L 411,22"/>` : ""}
      ${limitSudo ? `<circle class="viz-badge-bg is-pass" cx="583" cy="26" r="11"/><path class="viz-badge-icon" d="M 578,26 L 582,30 L 588,22"/>` : ""}

      <text class="viz-sub" x="340" y="144" text-anchor="middle">Every attacker step maps to a defender check</text>
    </svg>

    <div class="viz-controls viz-switches" role="group" aria-label="Defender controls">
      <button class="viz-pill ${noPw ? "is-safe" : ""}" type="button" data-viz-action="chain-toggle" data-val="noPw" aria-pressed="${noPw}">
        ${noPw ? "✓ " : ""}Disable SSH passwords
      </button>
      <button class="viz-pill ${fixSecrets ? "is-safe" : ""}" type="button" data-viz-action="chain-toggle" data-val="fixSecrets" aria-pressed="${fixSecrets}">
        ${fixSecrets ? "✓ " : ""}chmod 640 secrets.env
      </button>
      <button class="viz-pill ${limitSudo ? "is-safe" : ""}" type="button" data-viz-action="chain-toggle" data-val="limitSudo" aria-pressed="${limitSudo}">
        ${limitSudo ? "✓ " : ""}Limit deploy sudo
      </button>
    </div>

    <p class="viz-caption">${esc(statusText)}</p>
  </div>`;
}

// ---------- 5. Interactive Linux Shell & Dotfile Explorer -------------------

function renderShellNav() {
  const { dir, showAll } = vizState.shell;
  const isTmp = dir === "vartmp";
  const isEtc = dir === "etcacme";
  const isLog = dir === "varlog";

  const cmd = isLog
    ? showAll
      ? "grep -E 'WARN|ERROR' /var/log/acme/onboarding.log"
      : "ls -la /var/log/acme"
    : `${showAll ? "ls -la" : "ls"} ${isTmp ? "/var/tmp" : "/etc/acme"}`;

  let lines = [];
  let caption = "";
  let boxCls = "";
  if (isTmp) {
    if (showAll) {
      boxCls = "is-fail";
      lines = [
        "drwxrwxrwt  root root  .",
        "-rw-r--r--  root root  .backup-draft.env   <-- hidden dotfile!",
      ];
      caption = "`ls -la` reveals `.backup-draft.env` (starts with `.`). Plain `ls` hides it completely.";
    } else {
      lines = ["(no visible files)"];
      caption = "Plain `ls /var/tmp` looks empty! Toggle `ls -la` to reveal hidden dotfiles.";
    }
  } else if (isEtc) {
    boxCls = showAll ? "is-fail" : "";
    lines = showAll
      ? ["-rw-r--r--  root ops   secret-note.txt     <-- mode 644 (world-readable)"]
      : ["secret-note.txt"];
    caption = showAll
      ? "`ls -la` shows `root ops` and `-rw-r--r--` (644): the last `r--` lets any local user read it."
      : "Plain `ls` only shows filenames. Toggle `ls -la` to inspect owners, groups, and permissions.";
  } else {
    boxCls = showAll ? "is-pass" : "";
    lines = showAll
      ? [
          "WARN  deploy-prep: temporary draft in /var/tmp/.backup-draft.env",
          "ERROR security: probe 10.42.99.7 INCIDENT_ID=INC-4092",
          "WARN  audit: /etc/acme/secret-note.txt is world-readable (644)",
        ]
      : ["-rw-r--r--  root root  onboarding.log      (20 lines of events)"];
    caption = showAll
      ? "`grep -E 'WARN|ERROR'` filters noisy logs down to the exact security clues in one command."
      : "Logs sit in `/var/log/`. Toggle `grep WARN|ERROR` to filter out routine INFO noise.";
  }

  return `<div class="viz-card" data-viz="shell-nav">
    <div class="viz-head">
      <span class="viz-title">Interactive filesystem &amp; log explorer</span>
      <div class="viz-controls" role="group" aria-label="Directory">
        <button class="viz-pill" type="button" data-viz-action="shell-dir" data-val="vartmp" aria-pressed="${isTmp}">/var/tmp</button>
        <button class="viz-pill" type="button" data-viz-action="shell-dir" data-val="etcacme" aria-pressed="${isEtc}">/etc/acme</button>
        <button class="viz-pill" type="button" data-viz-action="shell-dir" data-val="varlog" aria-pressed="${isLog}">/var/log/acme</button>
        <button class="viz-pill ${showAll ? "is-safe" : ""}" type="button" data-viz-action="shell-toggle" data-val="all" aria-pressed="${showAll}">
          ${isLog ? (showAll ? "✓ grep WARN|ERROR" : "Run grep WARN|ERROR") : showAll ? "✓ ls -la (all)" : "Switch to ls -la"}
        </button>
      </div>
    </div>

    <svg class="viz-svg" viewBox="0 0 680 156" role="img" aria-label="Linux directory tree and live command output">
      <title>Linux filesystem tree and command output</title>
      <!-- Root tree on left -->
      <rect class="viz-panel-box" x="14" y="14" width="154" height="128" rx="8"/>
      <text class="viz-label" x="28" y="36">/ (root fs)</text>
      <path class="viz-edge" d="M 34,44 L 34,120 M 34,64 L 48,64 M 34,92 L 48,92 M 34,120 L 48,120"/>
      <text class="viz-code" x="54" y="68">${isTmp ? "> /var/tmp" : "  /var/tmp"}</text>
      <text class="viz-code" x="54" y="96">${isEtc ? "> /etc/acme" : "  /etc/acme"}</text>
      <text class="viz-code" x="54" y="124">${isLog ? "> /var/log/acme" : "  /var/log/acme"}</text>

      <!-- Active flow connector -->
      <path class="viz-edge viz-edge-flow viz-edge-learn" d="M 168,${isTmp ? 64 : isEtc ? 92 : 120} L 214,78"/>

      <!-- Terminal output box on right -->
      <rect class="viz-panel-box ${boxCls}" x="218" y="14" width="448" height="128" rx="8"/>
      <text class="viz-label" x="234" y="36">$ ${esc(cmd)}</text>
      ${lines.map((ln, idx) => `<text class="viz-code" x="234" y="${64 + idx * 24}">${esc(ln)}</text>`).join("")}
    </svg>

    <p class="viz-caption">${esc(caption)}</p>
  </div>`;
}

export function renderVisual(kind) {
  switch (kind) {
    case "topology": return renderTopology();
    case "shell-nav": return renderShellNav();
    case "ssh-config": return renderSSHConfig();
    case "chmod": return renderChmod();
    case "attack-chain": return renderAttackChain();
    default: return "";
  }
}

export function handleVisualAction(action, val) {
  switch (action) {
    case "topo-mode":
      vizState.topology.mode = val;
      return true;
    case "topo-node":
      vizState.topology.node = val;
      return true;
    case "shell-dir":
      vizState.shell.dir = val;
      return true;
    case "shell-toggle":
      vizState.shell.showAll = !vizState.shell.showAll;
      return true;
    case "ssh-toggle":
      vizState.ssh[val] = !vizState.ssh[val];
      return true;
    case "ssh-reload":
      vizState.ssh.liveRoot = vizState.ssh.legacyRoot;
      vizState.ssh.livePw = vizState.ssh.legacyPw;
      return true;
    case "chmod-bit": {
      const [who, maskStr] = val.split(":");
      vizState.chmod[who] ^= Number(maskStr);
      return true;
    }
    case "chmod-preset": {
      const [o, g, t] = val.split("").map(Number);
      vizState.chmod = { owner: o, group: g, others: t };
      return true;
    }
    case "chain-toggle":
      vizState.chain[val] = !vizState.chain[val];
      return true;
    default:
      return false;
  }
}
