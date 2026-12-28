// Blue Room UI. No framework: a hash router, a few render functions, and the API.
import { renderVisual, handleVisualAction } from "./course.js";

const $ = (sel, root = document) => root.querySelector(sel);

const ROLE_LABEL = { learn: "Learn", defender: "Defender", attacker: "Attacker" };
const ROLE_ICON = { learn: "i-book", defender: "i-shield", attacker: "i-target" };
const ROLE_ORDER = ["defender", "attacker"];

const TIER_NAME = {
  0: "Tier 0 · Basics",
  1: "Tier 1 · Access & Sudo",
  2: "Tier 2 · Network & Firewall",
  3: "Tier 3 · Incident Response",
  4: "Tier 4 · Web & TLS",
};

// Planned campaign missions (from ROADMAP.md O3). Automatically replaced if a
// real level with the same id exists in levels/.
const UPCOMING_LEVELS = [
  {
    id: "first-login", code: "00", tier: 0, title: "First Login & Logs",
    summary: "Navigate a Linux host, inspect users and permissions, and read system logs.",
    skills: ["ssh", "ls -la", "journalctl", "grep"],
  },
  {
    id: "stray-listener", code: "02", tier: 2, title: "The Stray Listener",
    summary: "Find an internal service accidentally bound to 0.0.0.0 and restrict it to localhost.",
    skills: ["ss -tlnp", "systemd", "127.0.0.1 binding"],
  },
  {
    id: "packet-gate", code: "03", tier: 2, title: "Packet Gate (nftables)",
    summary: "Write default-deny firewall rules without dropping active SSH or app traffic.",
    skills: ["nftables", "stateful rules", "egress control"],
  },
  {
    id: "ghost-cron", code: "04", tier: 3, title: "Persistence Hunt",
    summary: "Track down and evict hidden backdoors across cron, systemd, SSH keys and UID 0 accounts.",
    skills: ["crontab", "authorized_keys", "/etc/passwd", "process audit"],
  },
  {
    id: "breach-timeline", code: "05", tier: 3, title: "Auth Log Forensics",
    summary: "Reconstruct how an intruder entered the server by analyzing auth logs and shell history.",
    skills: ["auth.log", "timeline", "IOC extraction"],
  },
  {
    id: "leaked-env", code: "06", tier: 4, title: "Exposed .git & .env",
    summary: "Stop nginx from serving repository metadata and secrets, and lock down TLS headers.",
    skills: ["nginx", "security headers", "TLS"],
  },
];

const ui = {
  levels: [],
  active: null,       // currently running instance from /api/levels
  level: null,        // full detail of the open level
  view: "level",      // "level", "map", or "locked"
  lockedLevel: null,  // upcoming mission being previewed
  role: "defender",   // tab being viewed ("learn", "defender", or "attacker")
  lessonIdx: 0,       // active lesson index inside the Learn tab
  quizPick: {},       // lessonId -> picked option index
  busy: false,
  verdict: null,      // last defender verification
  notice: null,       // { kind, text }
  showPassword: false,
};

// ---------- API -------------------------------------------------------------

async function api(path, { method = "GET", body } = {}) {
  const res = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// ---------- Markdown (the small subset level authors use) -------------------

function escapeHTML(s) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}

function inline(s) {
  return escapeHTML(s)
    .replace(/`([^`]+)`/g, "<code>$1</code>")
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\*([^*]+)\*/g, "<em>$1</em>");
}

function markdown(src) {
  const lines = src.replace(/\r/g, "").split("\n");
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (line.startsWith("```")) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) code.push(lines[i]);
      i++;
      out.push(`<pre><code>${escapeHTML(code.join("\n"))}</code></pre>`);
      continue;
    }
    const h = line.match(/^(#{2,3})\s+(.*)/);
    if (h) { out.push(`<h2>${inline(h[2])}</h2>`); i++; continue; }
    const list = line.match(/^(\s*)([-*]|\d+\.)\s+/);
    if (list) {
      const ordered = /\d/.test(list[2]);
      const items = [];
      while (i < lines.length && /^\s*([-*]|\d+\.)\s+/.test(lines[i])) {
        items.push(`<li>${inline(lines[i].replace(/^\s*([-*]|\d+\.)\s+/, ""))}</li>`);
        i++;
      }
      out.push(ordered ? `<ol>${items.join("")}</ol>` : `<ul>${items.join("")}</ul>`);
      continue;
    }
    if (!line.trim()) { i++; continue; }
    const para = [];
    while (i < lines.length && lines[i].trim() && !/^(```|#{2,3}\s|\s*([-*]|\d+\.)\s)/.test(lines[i])) {
      para.push(lines[i]);
      i++;
    }
    out.push(`<p>${inline(para.join(" "))}</p>`);
  }
  return out.join("");
}

// ---------- Rendering -------------------------------------------------------

const icon = (id, cls = "icon") => `<svg class="${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;

function levelCode(lv, idx) {
  const hasTier0 = ui.levels.some((x) => x.tier === 0);
  const num = hasTier0 ? idx : idx + 1;
  return String(num).padStart(2, "0");
}

function campaignEntries() {
  const realIds = new Set(ui.levels.map((l) => l.id));
  const real = ui.levels.map((lv, i) => ({
    ...lv,
    code: levelCode(lv, i),
    locked: false,
  }));
  const upcoming = UPCOMING_LEVELS.filter((u) => !realIds.has(u.id)).map((u) => ({
    ...u,
    locked: true,
  }));
  return [...real, ...upcoming].sort((a, b) => a.tier - b.tier || a.code.localeCompare(b.code));
}

function scoreTotals() {
  let earned = 0;
  let possible = 0;
  let cleared = 0;
  let totalRoles = 0;
  for (const lv of ui.levels) {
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

function renderNav() {
  const current = location.hash.replace("#/", "");
  const entries = campaignEntries();
  const { earned, possible, cleared, totalRoles } = scoreTotals();
  const live = ui.active;

  const byTier = new Map();
  for (const item of entries) {
    if (!byTier.has(item.tier)) byTier.set(item.tier, []);
    byTier.get(item.tier).push(item);
  }

  let html = `
    <div class="hud" aria-label="Player status">
      <div class="hud-stats">
        <span class="hud-score">${earned} / ${possible} pts</span>
        <span class="hud-meta">${cleared}/${totalRoles} cleared</span>
      </div>
      <div class="hud-status">
        <span class="hud-dot ${live ? "is-live" : ""}"></span>
        <span>${live ? `Live: ${escapeHTML(live.levelId)} (${ROLE_LABEL[live.role]})` : "No lab running"}</span>
      </div>
    </div>
    <a class="nav-map-link" href="#/map" ${current === "map" ? 'aria-current="page"' : ""}>
      <span class="nav-map-left">${icon("i-grid")}Campaign Map</span>
      <span class="hud-meta">${ui.levels.length}/${entries.length}</span>
    </a>`;

  for (const [tier, items] of byTier) {
    const label = TIER_NAME[tier] || `Tier ${tier}`;
    html += `<p class="tier-label"><span>${escapeHTML(label)}</span></p><ul class="level-list">`;
    for (const lv of items) {
      const href = lv.locked ? `#/locked/${lv.id}` : `#/${lv.id}`;
      const isCur = lv.locked ? current === `locked/${lv.id}` : current === lv.id;
      let pips = "";
      if (lv.locked) {
        pips = icon("i-lock", "pip is-lock");
      } else {
        const defDone = Boolean(lv.progress?.defender?.completed);
        const atkDone = Boolean(lv.progress?.attacker?.completed);
        const lrnDone = lv.courseTotal > 0 && lv.courseDone >= lv.courseTotal;
        pips = `
          ${lv.courseTotal ? icon("i-book", `pip ${lrnDone ? "is-lrn" : ""}`) : ""}
          ${lv.roles?.defender ? icon("i-shield", `pip ${defDone ? "is-def" : ""}`) : ""}
          ${lv.roles?.attacker ? icon("i-target", `pip ${atkDone ? "is-atk" : ""}`) : ""}`;
      }
      html += `<li><a class="level-link ${lv.locked ? "is-locked" : ""}" href="${href}" ${isCur ? 'aria-current="page"' : ""}>
        <span class="level-num">${escapeHTML(lv.code)}</span>
        <span class="level-link-title">${escapeHTML(lv.title)}</span>
        <span class="level-pips" aria-hidden="true">${pips}</span>
      </a></li>`;
    }
    html += "</ul>";
  }
  $("#level-nav").innerHTML = html;
}

function renderCampaignMap() {
  const entries = campaignEntries();
  const { earned, possible, cleared, totalRoles } = scoreTotals();
  const byTier = new Map();
  for (const item of entries) {
    if (!byTier.has(item.tier)) byTier.set(item.tier, []);
    byTier.get(item.tier).push(item);
  }

  let sections = "";
  for (const [tier, items] of byTier) {
    const label = TIER_NAME[tier] || `Tier ${tier}`;
    const cards = items.map((lv) => {
      const href = lv.locked ? `#/locked/${lv.id}` : `#/${lv.id}`;
      const foot = lv.locked
        ? (lv.skills || []).map((s) => `<span class="badge">${escapeHTML(s)}</span>`).join("")
        : `
          ${lv.courseTotal ? `<span class="badge ${(lv.courseDone || 0) >= lv.courseTotal ? "badge-done" : "badge-learn"}">Learn ${lv.courseDone || 0}/${lv.courseTotal}</span>` : ""}
          ${lv.roles?.defender ? `<span class="badge ${lv.progress?.defender?.completed ? "badge-done" : ""}">Defender ${lv.progress?.defender?.score || 0}/${lv.points?.defender || 0}</span>` : ""}
          ${lv.roles?.attacker ? `<span class="badge ${lv.progress?.attacker?.completed ? "badge-done" : ""}">Attacker ${lv.progress?.attacker?.score || 0}/${lv.points?.attacker || 0}</span>` : ""}`;
      return `<a class="mission-card ${lv.locked ? "is-locked" : ""}" href="${href}">
        <div>
          <div class="mission-card-top">
            <span class="eyebrow">Mission ${escapeHTML(lv.code)}</span>
            ${lv.locked ? `<span class="badge">${icon("i-lock", "pip is-lock")} Planned</span>` : `<span class="badge badge-done">Playable</span>`}
          </div>
          <h3>${escapeHTML(lv.title)}</h3>
          <p>${escapeHTML(lv.summary)}</p>
        </div>
        <div class="mission-card-foot">${foot}</div>
      </a>`;
    }).join("");
    sections += `<section class="campaign-tier">
      <div class="campaign-tier-head"><h2>${escapeHTML(label)}</h2></div>
      <div class="campaign-grid">${cards}</div>
    </section>`;
  }

  $("#main").innerHTML = `
    <header class="level-head">
      <div class="level-head-main">
        <span class="eyebrow">Operations · ${ui.levels.length} playable · ${entries.length} total planned</span>
        <h1>Campaign Map</h1>
        <p>Every level is a real Docker Linux lab playable from both Defender and Attacker sides.</p>
      </div>
      <div class="level-head-badges">
        <span class="badge badge-learn">${earned} / ${possible} pts</span>
        <span class="badge ${cleared === totalRoles && totalRoles > 0 ? "badge-done" : ""}">${cleared}/${totalRoles} roles cleared</span>
      </div>
    </header>
    ${sections}`;
}

function renderLockedLevel(item) {
  const firstPlayable = ui.levels[0];
  $("#main").innerHTML = `
    <header class="level-head">
      <div class="level-head-main">
        <span class="eyebrow">${escapeHTML(TIER_NAME[item.tier] || `Tier ${item.tier}`)} · Mission ${escapeHTML(item.code)}</span>
        <h1>${escapeHTML(item.title)}</h1>
        <p>${escapeHTML(item.summary)}</p>
      </div>
      <div class="level-head-badges">
        <span class="badge badge-draft">Coming soon</span>
      </div>
    </header>
    <section class="dossier-card">
      <p class="muted">This mission is on the Blue Room campaign roadmap and isn't built yet. Each level ships as a standalone Docker environment with symmetric Defender and Attacker paths.</p>
      <div>
        <span class="field-label">Skills covered</span>
        <div class="skill-tags">${(item.skills || []).map((s) => `<span class="badge badge-learn">${escapeHTML(s)}</span>`).join("")}</div>
      </div>
      <div class="actions">
        ${firstPlayable ? `<a class="btn btn-primary" href="#/${escapeHTML(firstPlayable.id)}">Play ${escapeHTML(firstPlayable.title)}</a>` : ""}
        <a class="btn" href="#/map">Back to Campaign Map</a>
      </div>
    </section>`;
}

function renderLevel() {
  if (ui.view === "map") { renderCampaignMap(); return; }
  if (ui.view === "locked" && ui.lockedLevel) { renderLockedLevel(ui.lockedLevel); return; }

  const lv = ui.level;
  const main = $("#main");
  if (!lv) { main.innerHTML = `<p class="empty">Pick a level.</p>`; return; }

  const roles = ROLE_ORDER.filter((r) => lv.roles[r]);
  const hasCourse = Boolean(lv.course?.lessons?.length);
  if (ui.role === "learn" && !hasCourse) ui.role = roles[0];
  if (ui.role !== "learn" && !lv.roles[ui.role]) ui.role = roles[0];

  const tabsList = [];
  if (hasCourse) {
    const total = lv.course.lessons.length;
    const done = (lv.course.lessonsDone || []).length;
    const badge = done >= total
      ? '<span class="badge badge-done">Done</span>'
      : done > 0
        ? `<span class="badge badge-learn">${done}/${total}</span>`
        : '<span class="badge badge-learn">Optional</span>';
    tabsList.push(`<button class="role-tab" role="tab" type="button" data-role="learn" data-tab="learn"
      aria-selected="${ui.role === "learn"}">${icon("i-book")}Learn ${badge}</button>`);
  }
  for (const r of roles) {
    const p = lv.roles[r].progress;
    tabsList.push(`<button class="role-tab" role="tab" type="button" data-role="${r}" data-tab="${r}"
      aria-selected="${r === ui.role}">${icon(ROLE_ICON[r])}${ROLE_LABEL[r]}
      ${lv.roles[r].status === "draft" ? '<span class="badge badge-draft">Draft</span>' : ""}
      ${p?.completed ? '<span class="badge badge-done">Done</span>' : ""}</button>`);
  }

  let bodyHTML = "";
  if (ui.role === "learn") {
    bodyHTML = renderCourse(lv);
  } else {
    const role = lv.roles[ui.role];
    const showPrimerBanner = hasCourse && (lv.course.lessonsDone || []).length < lv.course.lessons.length;
    const totalMins = hasCourse ? lv.course.lessons.reduce((a, l) => a + (l.minutes || 1), 0) : 0;
    const primerBanner = showPrimerBanner
      ? `<div class="primer-banner">
          <p><strong>New here?</strong> Try the optional ${totalMins}-min interactive primer first.</p>
          <button class="btn btn-sm" type="button" data-tab="learn">${icon("i-book")}Learn primer</button>
        </div>`
      : "";
    bodyHTML = `<div class="level-body">
      <div>
        ${primerBanner}
        <article class="prose">${markdown(role.briefing)}</article>
        ${renderHints(role)}
        ${role.debrief ? `<section class="section"><h2 class="section-title">Debrief</h2><div class="debrief prose">${markdown(role.debrief)}</div></section>` : ""}
      </div>
      <aside class="panel" aria-label="Session">${renderPanel(lv, role)}</aside>
    </div>`;
  }

  const earned = roles.reduce((sum, r) => sum + (lv.roles[r].progress?.score || 0), 0);
  const possible = roles.reduce((sum, r) => sum + (lv.roles[r].points || 0), 0);
  const lvIdx = ui.levels.findIndex((x) => x.id === lv.id);
  const code = levelCode(lv, lvIdx >= 0 ? lvIdx : 0);

  main.innerHTML = `
    <header class="level-head">
      <div class="level-head-main">
        <span class="eyebrow">Tier ${lv.tier} · Mission ${code} · ${escapeHTML(lv.id)}</span>
        <h1>${escapeHTML(lv.title)}</h1>
        <p>${escapeHTML(lv.summary)}</p>
      </div>
      <div class="level-head-badges">
        <span class="badge ${earned >= possible && possible > 0 ? "badge-done" : ""}">${earned} / ${possible} pts</span>
      </div>
    </header>
    <div data-role="${ui.role}">
      <div class="role-tabs" role="tablist" aria-label="Mode">${tabsList.join("")}</div>
      ${bodyHTML}
    </div>`;
}

function renderCourse(lv) {
  const c = lv.course;
  const lessons = c.lessons;
  if (ui.lessonIdx < 0 || ui.lessonIdx >= lessons.length) ui.lessonIdx = 0;
  const lesson = lessons[ui.lessonIdx];
  const doneSet = new Set(c.lessonsDone || []);
  const isDone = doneSet.has(lesson.id);
  const totalMins = lessons.reduce((a, l) => a + (l.minutes || 1), 0);

  const outline = lessons.map((l, idx) => {
    const done = doneSet.has(l.id);
    return `<li><button class="lesson-btn ${done ? "is-done" : ""}" type="button" data-lesson="${idx}"
      ${idx === ui.lessonIdx ? 'aria-current="step"' : ""}>
      ${icon(done ? "i-check" : "i-dot")}
      <span>${escapeHTML(l.title)}</span>
      <span class="lesson-mins">${l.minutes || 1}m</span>
    </button></li>`;
  }).join("");

  let quizHTML = "";
  if (lesson.quiz) {
    const picked = ui.quizPick[lesson.id];
    const answered = picked !== undefined;
    const correct = answered && picked === lesson.quiz.answer;
    const opts = lesson.quiz.options.map((opt, idx) => {
      const cls = !answered ? "" : idx === lesson.quiz.answer ? "is-right" : idx === picked ? "is-wrong" : "";
      return `<button class="quiz-opt ${cls}" type="button" data-quiz-lesson="${escapeHTML(lesson.id)}" data-quiz-opt="${idx}">
        ${escapeHTML(opt)}
      </button>`;
    }).join("");
    quizHTML = `<section class="quiz-box" aria-label="Quick check">
      <span class="field-label">Quick check (optional)</span>
      <p class="quiz-q">${escapeHTML(lesson.quiz.question)}</p>
      <div class="quiz-opts">${opts}</div>
      ${answered ? `<p class="notice ${correct ? "notice-pass" : "notice-fail"}">${correct ? "Correct! " : "Not quite. "}${escapeHTML(lesson.quiz.explain)}</p>` : ""}
    </section>`;
  }

  const isLast = ui.lessonIdx === lessons.length - 1;
  const navHTML = `<div class="lesson-nav">
    <div>
      ${ui.lessonIdx > 0 ? `<button class="btn" type="button" data-lesson="${ui.lessonIdx - 1}">Previous</button>` : ""}
    </div>
    <div class="actions">
      ${!isDone ? `<button class="btn" type="button" data-complete-lesson="${escapeHTML(lesson.id)}">Mark complete</button>` : ""}
      ${!isLast
        ? `<button class="btn btn-primary" type="button" data-lesson-next="${escapeHTML(lesson.id)}">Next lesson</button>`
        : `<button class="btn btn-primary" type="button" data-tab="defender">${icon("i-shield")}Play Defender</button>
           <button class="btn" type="button" data-tab="attacker">${icon("i-target")}Play Attacker</button>`}
    </div>
  </div>`;

  return `<div class="level-body">
    <div>
      <div class="lesson-head">
        <h2>${escapeHTML(lesson.title)}</h2>
        <span class="badge ${isDone ? "badge-done" : "badge-learn"}">${isDone ? "Completed" : `~${lesson.minutes || 1} min`}</span>
      </div>
      ${lesson.visual ? renderVisual(lesson.visual) : ""}
      <article class="prose">${markdown(lesson.body)}</article>
      ${quizHTML}
      ${navHTML}
    </div>
    <aside class="panel" aria-label="Course outline">
      <h2 class="panel-title">${escapeHTML(c.title)}</h2>
      <p class="muted">${escapeHTML(c.summary)}</p>
      <div>
        <span class="field-label">Progress · ${doneSet.size} of ${lessons.length} (~${totalMins} min total)</span>
        <progress class="course-progress" value="${doneSet.size}" max="${lessons.length}"></progress>
      </div>
      <ul class="lesson-list">${outline}</ul>
      <div class="actions">
        <button class="btn btn-sm" type="button" data-tab="defender">${icon("i-shield")}Skip to Defender</button>
        <button class="btn btn-sm" type="button" data-tab="attacker">${icon("i-target")}Skip to Attacker</button>
      </div>
    </aside>
  </div>`;
}

function renderHints(role) {
  if (!role.hintCount) return "";
  const shown = role.hints.map((h, n) => `<div class="hint"><span class="hint-label">Hint ${n + 1}</span><div class="prose">${markdown(h)}</div></div>`).join("");
  const more = role.hints.length < role.hintCount
    ? `<button class="btn" type="button" data-action="hint" ${ui.busy ? "disabled" : ""}>Show hint ${role.hints.length + 1} of ${role.hintCount}</button>`
    : "";
  return `<section class="section"><h2 class="section-title">Hints</h2>${shown}${more}</section>`;
}

function renderPanel(lv, role) {
  const active = lv.active;
  const mine = active && active.levelId === lv.id && active.role === ui.role;
  const disabled = ui.busy ? "disabled" : "";
  const parts = [`<h2 class="panel-title">${ROLE_LABEL[ui.role]} session</h2>`];

  if (role.status === "draft") {
    parts.push(`<p class="notice notice-draft">This role is a draft. It starts and scores, but it may not be beatable yet.</p>`);
  }

  if (!mine) {
    if (active) {
      parts.push(`<p class="muted">Another session is running (${escapeHTML(active.levelId)}, ${ROLE_LABEL[active.role]}). Starting this one stops it.</p>`);
    }
    parts.push(`<p class="muted">Starting builds and boots the containers with fresh passwords and flags. The first start of a level can take a minute or two.</p>`);
    parts.push(`<div class="actions"><button class="btn btn-primary" type="button" data-action="start" ${disabled}>${ui.busy ? "Starting…" : `Start as ${ROLE_LABEL[ui.role]}`}</button></div>`);
  } else {
    parts.push(`<div><span class="field-label">Connect</span>
      <div class="copy-row"><span class="copy-value" id="ssh-cmd">${escapeHTML(active.ssh)}</span>
      <button class="btn btn-icon" type="button" data-copy="ssh-cmd" aria-label="Copy SSH command">${icon("i-copy")}</button></div></div>`);
    if (active.password) {
      parts.push(`<div><span class="field-label">Password</span>
        <div class="copy-row"><span class="copy-value" id="pw">${ui.showPassword ? escapeHTML(active.password) : "•".repeat(12)}</span>
        <button class="btn btn-icon" type="button" data-action="toggle-pw" aria-label="${ui.showPassword ? "Hide" : "Show"} password">${icon("i-eye")}</button>
        <button class="btn btn-icon" type="button" data-copy-text="${escapeHTML(active.password)}" aria-label="Copy password">${icon("i-copy")}</button></div></div>`);
    }

    if (role.checks?.length) parts.push(renderChecks(role));
    if (role.scored) parts.push(renderFlags(role));

    parts.push(`<div class="actions">
      ${role.checks?.length ? `<button class="btn btn-primary" type="button" data-action="verify" ${disabled}>${ui.busy ? "Working…" : "Verify"}</button>` : ""}
      <button class="btn" type="button" data-action="start" ${disabled}>Reset</button>
      <button class="btn" type="button" data-action="stop" ${disabled}>Stop</button>
    </div>`);
  }

  if (ui.notice) parts.push(`<p class="notice notice-${ui.notice.kind}" role="status">${escapeHTML(ui.notice.text)}</p>`);
  return parts.join("");
}

function renderChecks(role) {
  const byName = new Map((ui.verdict?.results || []).map((r) => [r.name, r]));
  const group = (kind, title) => {
    const items = role.checks.filter((c) => c.kind === kind).map((c) => {
      const r = byName.get(c.name);
      const state = r ? (r.passed ? "pass" : "fail") : "pending";
      const ic = { pass: "i-check", fail: "i-x", pending: "i-dot" }[state];
      const label = { pass: "Passed", fail: "Failed", pending: "Not checked yet" }[state];
      return `<li class="result result-${state}">${icon(ic)}<div><span class="visually-hidden">${label}: </span>
        <span class="result-name">${escapeHTML(c.name)}</span>
        ${r && !r.passed && r.detail ? `<p class="result-detail">${escapeHTML(r.detail)}</p>` : ""}</div></li>`;
    }).join("");
    return `<div><span class="field-label">${title}</span><ul class="results">${items}</ul></div>`;
  };
  return group("security", "Secure") + group("service", "Still working");
}

function renderFlags(role) {
  const found = new Set(role.progress?.flagsFound || []);
  const items = role.flags.map((f) => {
    const state = found.has(f.id) ? "pass" : "pending";
    return `<li class="result result-${state}">${icon(state === "pass" ? "i-check" : "i-dot")}
      <div><span class="result-name">${escapeHTML(f.name)}</span> <span class="result-kind">${f.points} pts</span></div></li>`;
  }).join("");
  return `<div><span class="field-label">Flags · score ${role.progress?.score || 0}</span><ul class="results">${items}</ul></div>
    <form class="copy-row" data-form="flag">
      <label class="visually-hidden" for="flag-input">Flag</label>
      <input class="input" id="flag-input" name="flag" placeholder="BR{…}" autocomplete="off" spellcheck="false" required>
      <button class="btn btn-primary" type="submit" ${ui.busy ? "disabled" : ""}>Submit</button>
    </form>`;
}

// ---------- Actions ---------------------------------------------------------

async function loadLevels() {
  const data = await api("/api/levels");
  ui.levels = data.levels || [];
  ui.active = data.active || null;
  renderNav();
}

async function openLevel(route) {
  if (!route && ui.levels.length) { location.hash = `#/${ui.levels[0].id}`; return; }
  if (route === "map") {
    ui.view = "map";
    ui.lockedLevel = null;
    renderNav();
    renderLevel();
    return;
  }
  if (route.startsWith("locked/")) {
    const lid = route.slice("locked/".length);
    ui.view = "locked";
    ui.lockedLevel = UPCOMING_LEVELS.find((u) => u.id === lid) || null;
    renderNav();
    renderLevel();
    return;
  }
  ui.view = "level";
  ui.lockedLevel = null;
  try {
    ui.level = await api(`/api/levels/${encodeURIComponent(route)}`);
  } catch (e) {
    ui.level = null;
  }
  const a = ui.level?.active;
  if (a && a.levelId === route) ui.role = a.role;
  ui.lessonIdx = 0;
  ui.verdict = null;
  ui.notice = null;
  renderNav();
  renderLevel();
}

async function markLessonDone(lessonId) {
  if (!ui.level?.course) return;
  try {
    const res = await api(`/api/levels/${encodeURIComponent(ui.level.id)}/course/${encodeURIComponent(lessonId)}`, { method: "POST" });
    ui.level.course.lessonsDone = res.lessonsDone || [];
    await loadLevels();
  } catch {
    // Non-blocking: keep UI responsive even if saving progress fails.
  }
}

async function refresh() {
  ui.level = await api(`/api/levels/${encodeURIComponent(ui.level.id)}`);
  await loadLevels();
  renderLevel();
}

async function run(fn) {
  if (ui.busy) return;
  ui.busy = true;
  renderLevel();
  try {
    await fn();
  } catch (e) {
    ui.notice = { kind: "fail", text: e.message };
  } finally {
    ui.busy = false;
    renderLevel();
  }
}

const actions = {
  start: () => run(async () => {
    ui.verdict = null;
    ui.notice = null;
    ui.showPassword = false;
    await api(`/api/levels/${ui.level.id}/start`, { method: "POST", body: { role: ui.role } });
    await refresh();
    ui.notice = { kind: "pass", text: "Running. Connect with the SSH command above." };
  }),
  stop: () => run(async () => {
    await api("/api/stop", { method: "POST" });
    ui.verdict = null;
    ui.notice = null;
    await refresh();
  }),
  verify: () => run(async () => {
    ui.verdict = await api(`/api/levels/${ui.level.id}/verify`, { method: "POST" });
    const failed = ui.verdict.results.filter((r) => !r.passed).length;
    ui.notice = ui.verdict.passed
      ? { kind: "pass", text: "All checks pass. Server secured and still working. Debrief unlocked." }
      : { kind: "fail", text: `${failed} check${failed === 1 ? "" : "s"} failing.` };
    await refresh();
  }),
  hint: () => run(async () => {
    await api(`/api/levels/${ui.level.id}/hints/${ui.level.roles[ui.role].hints.length}?role=${ui.role}`, { method: "POST" });
    await refresh();
  }),
  "toggle-pw": () => { ui.showPassword = !ui.showPassword; renderLevel(); },
};

document.addEventListener("click", (e) => {
  const viz = e.target.closest("[data-viz-action]");
  if (viz && handleVisualAction(viz.dataset.vizAction, viz.dataset.val)) { renderLevel(); return; }
  const quiz = e.target.closest("[data-quiz-opt]");
  if (quiz) {
    const lid = quiz.dataset.quizLesson;
    const opt = Number(quiz.dataset.quizOpt);
    ui.quizPick[lid] = opt;
    const lesson = ui.level?.course?.lessons?.find((l) => l.id === lid);
    if (lesson?.quiz && opt === lesson.quiz.answer) {
      markLessonDone(lid).then(renderLevel);
    }
    renderLevel();
    return;
  }
  const comp = e.target.closest("[data-complete-lesson]");
  if (comp) { markLessonDone(comp.dataset.completeLesson).then(renderLevel); return; }
  const next = e.target.closest("[data-lesson-next]");
  if (next) {
    markLessonDone(next.dataset.lessonNext).then(() => {
      ui.lessonIdx = Math.min(ui.lessonIdx + 1, (ui.level?.course?.lessons?.length || 1) - 1);
      renderLevel();
    });
    return;
  }
  const ls = e.target.closest("[data-lesson]");
  if (ls) { ui.lessonIdx = Number(ls.dataset.lesson); renderLevel(); return; }
  const tab = e.target.closest("[data-tab]");
  if (tab) { ui.role = tab.dataset.tab; ui.verdict = null; ui.notice = null; renderLevel(); return; }
  const act = e.target.closest("[data-action]");
  if (act && actions[act.dataset.action]) { actions[act.dataset.action](); return; }
  const copy = e.target.closest("[data-copy], [data-copy-text]");
  if (copy) {
    const text = copy.dataset.copyText ?? $(`#${copy.dataset.copy}`).textContent;
    navigator.clipboard?.writeText(text).then(() => {
      ui.notice = { kind: "pass", text: "Copied." };
      renderLevel();
    });
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key !== "Enter" && e.key !== " ") return;
  const viz = e.target.closest("g[data-viz-action]");
  if (viz && handleVisualAction(viz.dataset.vizAction, viz.dataset.val)) {
    e.preventDefault();
    renderLevel();
  }
});

document.addEventListener("submit", (e) => {
  if (e.target.dataset.form !== "flag") return;
  e.preventDefault();
  const value = new FormData(e.target).get("flag");
  run(async () => {
    const r = await api(`/api/levels/${ui.level.id}/flag`, { method: "POST", body: { flag: value } });
    if (!r.correct) ui.notice = { kind: "fail", text: "That's not one of this instance's flags." };
    else if (r.duplicate) ui.notice = { kind: "draft", text: `Already scored: ${r.flagName}.` };
    else ui.notice = { kind: "pass", text: `Captured ${r.flagName}, +${r.points} points.${r.completed ? " All flags found. Debrief unlocked." : ""}` };
    await refresh();
  });
});

// Theme: follow the system unless the user picked one here.
const THEME_KEY = "blueroom-theme";
function applyTheme(t) { if (t) document.documentElement.dataset.theme = t; }
try { applyTheme(localStorage.getItem(THEME_KEY)); } catch {}
$("#theme-toggle").addEventListener("click", () => {
  const dark = document.documentElement.dataset.theme
    ? document.documentElement.dataset.theme === "dark"
    : matchMedia("(prefers-color-scheme: dark)").matches;
  const next = dark ? "light" : "dark";
  applyTheme(next);
  try { localStorage.setItem(THEME_KEY, next); } catch {}
});

window.addEventListener("hashchange", () => openLevel(location.hash.replace("#/", "")));

loadLevels()
  .then(() => openLevel(location.hash.replace("#/", "")))
  .catch((e) => { $("#main").innerHTML = `<p class="notice notice-fail">${escapeHTML(e.message)}</p>`; });
