// Blue Room UI. No framework: a hash router, a few render functions, and the API.

const $ = (sel, root = document) => root.querySelector(sel);

const ROLE_LABEL = { defender: "Defender", attacker: "Attacker" };
const ROLE_ICON = { defender: "i-shield", attacker: "i-target" };
const ROLE_ORDER = ["defender", "attacker"];

const ui = {
  levels: [],
  level: null,        // full detail of the open level
  role: "defender",   // tab being viewed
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

const icon = (id) => `<svg class="icon" aria-hidden="true"><use href="#${id}"/></svg>`;

function renderNav() {
  const current = location.hash.replace("#/", "");
  const byTier = new Map();
  for (const lv of ui.levels) {
    if (!byTier.has(lv.tier)) byTier.set(lv.tier, []);
    byTier.get(lv.tier).push(lv);
  }
  let html = "";
  for (const [tier, levels] of byTier) {
    html += `<p class="tier-label">Tier ${tier}</p><ul class="level-list">`;
    for (const lv of levels) {
      const done = ROLE_ORDER.filter((r) => lv.progress?.[r]?.completed).map((r) => ROLE_LABEL[r]);
      html += `<li><a class="level-link" href="#/${lv.id}" ${lv.id === current ? 'aria-current="page"' : ""}>
        <span class="level-link-title">${escapeHTML(lv.title)}</span>
        <span class="level-link-meta">${done.length ? `Done: ${done.join(", ")}` : "Not started"}</span>
      </a></li>`;
    }
    html += "</ul>";
  }
  $("#level-nav").innerHTML = html;
}

function renderLevel() {
  const lv = ui.level;
  const main = $("#main");
  if (!lv) { main.innerHTML = `<p class="empty">Pick a level.</p>`; return; }

  const roles = ROLE_ORDER.filter((r) => lv.roles[r]);
  if (!lv.roles[ui.role]) ui.role = roles[0];
  const role = lv.roles[ui.role];

  const tabs = roles.map((r) => {
    const p = lv.roles[r].progress;
    return `<button class="role-tab" role="tab" type="button" data-role="${r}" data-tab="${r}"
      aria-selected="${r === ui.role}">${icon(ROLE_ICON[r])}${ROLE_LABEL[r]}
      ${lv.roles[r].status === "draft" ? '<span class="badge badge-draft">Draft</span>' : ""}
      ${p?.completed ? '<span class="badge badge-done">Done</span>' : ""}</button>`;
  }).join("");

  main.innerHTML = `
    <header class="level-head">
      <span class="eyebrow">Tier ${lv.tier} · ${escapeHTML(lv.id)}</span>
      <h1>${escapeHTML(lv.title)}</h1>
      <p>${escapeHTML(lv.summary)}</p>
    </header>
    <div data-role="${ui.role}">
      <div class="role-tabs" role="tablist" aria-label="Play as">${tabs}</div>
      <div class="level-body">
        <div>
          <article class="prose">${markdown(role.briefing)}</article>
          ${renderHints(role)}
          ${role.debrief ? `<section class="section"><h2 class="section-title">Debrief</h2><div class="debrief prose">${markdown(role.debrief)}</div></section>` : ""}
        </div>
        <aside class="panel" aria-label="Session">${renderPanel(lv, role)}</aside>
      </div>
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
  renderNav();
}

async function openLevel(id) {
  if (!id && ui.levels.length) { location.hash = `#/${ui.levels[0].id}`; return; }
  try {
    ui.level = await api(`/api/levels/${encodeURIComponent(id)}`);
  } catch (e) {
    ui.level = null;
  }
  const a = ui.level?.active;
  if (a && a.levelId === id) ui.role = a.role;
  ui.verdict = null;
  ui.notice = null;
  renderNav();
  renderLevel();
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
