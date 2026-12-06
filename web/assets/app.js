import { api, esc, tag, chip, usd, pct, rate, int, ago, inFuture, clock, stamp, WORD, OUTCOME, MARK, HORIZONS, certUrl, birthsChart, survivalChart, rateCi, certificate, wireReceipts, toast, watch, starBtn, wireStars, embedBlock, wireCopy, theme } from "./common.js";

document.querySelectorAll("[data-mark]").forEach((e) => (e.outerHTML = MARK));
const ICONS = {
  overview: '<path d="M3 3h6v8H3zM11 3h6v5h-6zM11 10h6v7h-6zM3 13h6v4H3z"/>',
  registry: '<path d="M3 5h14M3 10h14M3 15h14"/>',
  scoreboard: '<path d="M4 16V9M10 16V4M16 16v-5"/>',
  outcomes: '<path d="M10 3v14M5 8h10"/>',
  receipts: '<path d="M5 2h10v16l-2.5-1.5L10 18l-2.5-1.5L5 18zM8 7h4M8 10h4"/>',
  status: '<circle cx="10" cy="10" r="6"/><path d="M10 7v3l2 2"/>',
  live: '<circle cx="10" cy="10" r="2"/><path d="M6.2 13.8a5.4 5.4 0 010-7.6M13.8 6.2a5.4 5.4 0 010 7.6M3.6 16.4a9 9 0 010-12.8M16.4 3.6a9 9 0 010 12.8"/>',
  watchlist: '<path d="M10 2.8l2.2 4.6 5 .7-3.6 3.5.9 5L10 14.2l-4.5 2.4.9-5L2.8 8.1l5-.7z"/>',
  docs: '<path d="M5 2.5h7l3 3v12H5zM12 2.5v3h3M7.5 9.5h5M7.5 12.5h5"/>',
};
document.querySelectorAll("[data-view]").forEach((a) => (a.querySelector(".ic").innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[a.dataset.view]}</svg>`));

const $ = (s, r = document) => r.querySelector(s);
const view = $("#view");
const TITLES = { overview: "Overview", live: "Live", registry: "Registry", check: "Tag a token", scoreboard: "Scoreboard", outcomes: "Outcomes", receipts: "Receipts", status: "Status", watchlist: "Watchlist" };
let timer = null;
let current = "overview";
let state = { verdict: "", q: "", offset: 0 };

const tokCell = (t) => `<div class="tok">${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : '<span class="lg"></span>'}<span><b>${esc(t.symbol)}</b><small>${esc(t.name)}</small></span></div>`;
const topReason = (t) => (t.reasons.find((r) => r.kind === "hard" || r.kind === "risk") ?? t.reasons.find((r) => r.kind !== "info") ?? t.reasons[0])?.text ?? "";
const outcomeCell = (t) => (t.latest ? `${chip(t.latest.status, `${OUTCOME[t.latest.status]} at ${t.latest.label}`)}` : chip("PENDING", `1h check ${inFuture(t.certAt + 3600e3).replace("in ", "in ")}`));
const empty = (title, body) => `<div class="empty"><strong>${esc(title)}</strong><br>${body}</div>`;
const loading = (h = 200) => `<div class="skeleton" style="height:${h}px"></div>`;

/* ---------- Router ---------- */
function route() {
  const seg = location.pathname.replace(/^\/app\/?/, "").split("/")[0] || "overview";
  const name = TITLES[seg] ? seg : "overview";
  current = name;
  if (name === "live") { live.unread = 0; $("#n-live").textContent = ""; }
  document.querySelectorAll("[data-view]").forEach((a) => (a.dataset.view === name ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current")));
  $("#title").textContent = TITLES[name];
  document.title = `${TITLES[name]} · Day Zero`;
  clearInterval(timer);
  $("#side").classList.remove("open");
  view.innerHTML = loading(320);
  VIEWS[name]().catch((e) => (view.innerHTML = empty("This view could not load.", esc(e.message))));
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a[href^='/app']");
  if (!a || e.metaKey || e.ctrlKey || e.shiftKey || a.target) return;
  e.preventDefault();
  history.pushState(null, "", a.getAttribute("href"));
  route();
  view.focus({ preventScroll: true });
  scrollTo(0, 0);
});
addEventListener("popstate", route);
$("#menu").addEventListener("click", () => {
  const open = $("#side").classList.toggle("open");
  $("#menu").setAttribute("aria-expanded", open);
});
$("#search").addEventListener("submit", (e) => {
  e.preventDefault();
  state = { ...state, q: $("#q").value.trim(), offset: 0 };
  if (!location.pathname.startsWith("/app/registry")) history.pushState(null, "", "/app/registry");
  route();
});

/* ---------- Drawer ---------- */
const drawer = $("#drawer");
drawer.addEventListener("click", (e) => { if (e.target === drawer || e.target.closest("[data-close]")) drawer.close(); });
async function openCert(chain, address) {
  $("#drawer-body").innerHTML = loading(420);
  $("#drawer-star").innerHTML = "";
  $("#drawer-open").href = certUrl({ chain, address });
  drawer.showModal();
  try {
    const t = await api(`/api/token/${encodeURIComponent(chain)}/${encodeURIComponent(address)}`);
    $("#drawer-title").textContent = `${t.symbol} certificate`;
    $("#drawer-star").innerHTML = t.source === "live" ? starBtn(t) : "";
    $("#drawer-body").innerHTML = certificate(t) + `<div class="cert-after">${embedBlock(t)}</div>`;
  } catch (e) {
    $("#drawer-body").innerHTML = empty("Could not load this certificate.", esc(e.message));
  }
}
document.addEventListener("click", (e) => {
  const row = e.target.closest("[data-cert]");
  if (!row || e.target.closest("a,button")) return;
  const [chain, address] = row.dataset.cert.split(":");
  openCert(chain, address);
});
document.addEventListener("keydown", (e) => {
  const row = e.target.closest?.("[data-cert]");
  if (row && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); const [c, a] = row.dataset.cert.split(":"); openCert(c, a); }
});
wireReceipts(document);
wireStars(document);
wireCopy(document);

/* ---------- Health in the sidebar ---------- */
async function health() {
  try {
    const s = await api("/api/status");
    const el = $("#health");
    el.className = `health ${s.healthy ? "ok" : "bad"}`;
    el.lastElementChild.textContent = s.healthy ? `Collector live, last call ${ago(s.lastCallAt)}` : `Collector quiet since ${s.lastCallAt ? ago(s.lastCallAt) : "start"}`;
  } catch {}
}
health();
setInterval(health, 30_000);

const tokenRow = (t) => `<tr class="click" tabindex="0" data-cert="${esc(t.chain)}:${esc(t.address)}"><td>${tokCell(t)}</td><td>${chip(t.verdict)}</td><td class="r num">${esc(t.risk)}</td><td class="r num">${t.ageAtCertMin == null ? "–" : `${esc(t.ageAtCertMin)} min`}</td><td class="r num">${esc(usd(t.liq0))}</td><td><div class="reason">${esc(topReason(t))}</div></td><td>${outcomeCell(t)}</td><td class="num faint">${esc(ago(t.certAt))}</td></tr>`;
const tokenHead = `<thead><tr><th>Token</th><th>Tag</th><th class="r">Risk</th><th class="r">Age at tag</th><th class="r">Liquidity</th><th>Main reason</th><th>Outcome</th><th>Tagged</th></tr></thead>`;

/* ---------- Live wire: one poller for the whole dashboard ---------- */
// New tags and follow-ups since the last look. The cursor is the server's own
// clock, so a slow laptop clock cannot skip or repeat events.
const live = { cursor: Date.now() - 3 * 3600e3, tags: [], grades: [], unread: 0, fresh: new Set(), last: 0, primed: false };
const key = (x) => `${x.chain}:${x.address}${x.label ? `:${x.label}` : ""}`;
async function poll() {
  try {
    const ev = await api(`/api/events?since=${live.cursor}`);
    live.cursor = ev.now;
    live.last = Date.now();
    const known = new Set([...live.tags, ...live.grades].map(key));
    const tags = ev.tags.filter((t) => !known.has(key(t)));
    const grades = ev.grades.filter((g) => !known.has(key(g)));
    live.tags = [...tags, ...live.tags].slice(0, 48);
    live.grades = [...grades, ...live.grades].slice(0, 80);
    if (live.primed) {
      tags.forEach((t) => live.fresh.add(key(t)));
      grades.forEach((g) => live.fresh.add(key(g)));
      if (current !== "live") live.unread += tags.length;
      const mine = new Set(watch.list());
      for (const g of grades.filter((g) => mine.has(`${g.chain}:${g.address}`)))
        toast(`${g.symbol} (watching): ${OUTCOME[g.status].toLowerCase()} at the ${g.label} check${g.priceMove != null ? `, price ${pct(g.priceMove)}` : ""}`);
      if (grades.some((g) => mine.has(`${g.chain}:${g.address}`)) && current === "watchlist") VIEWS.watchlist();
    }
    live.primed = true;
    $("#n-live").textContent = live.unread ? (live.unread > 99 ? "99+" : live.unread) : "";
    if (current === "live") paintLive(tags.length + grades.length > 0);
  } catch {}
}
poll();
setInterval(poll, 15_000);

const countWatch = () => ($("#n-watch").textContent = watch.list().length || "");
countWatch();
addEventListener("watch-change", countWatch);

/* ---------- Theme ---------- */
const SUN = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><circle cx="10" cy="10" r="3.5"/><path d="M10 2v2M10 16v2M2 10h2M16 10h2M4.3 4.3l1.4 1.4M14.3 14.3l1.4 1.4M4.3 15.7l1.4-1.4M14.3 5.7l1.4-1.4"/></svg>';
const MOON = '<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M16 12.5A6.5 6.5 0 017.5 4a6.5 6.5 0 108.5 8.5z"/></svg>';
const paintTheme = () => {
  const dark = theme.get() === "dark";
  $("#theme").innerHTML = dark ? SUN : MOON;
  $("#theme").setAttribute("aria-label", dark ? "Switch to light theme" : "Switch to dark theme");
  $("#theme").title = dark ? "Light theme" : "Dark theme";
};
paintTheme();
$("#theme").addEventListener("click", () => { theme.toggle(); paintTheme(); });

/* ---------- Command palette ---------- */
const pal = $("#palette");
const palQ = $("#pal-q");
const palList = $("#pal-list");
const GO = [
  ["Overview", "/app"], ["Live", "/app/live"], ["Registry", "/app/registry"], ["Scoreboard", "/app/scoreboard"], ["Outcomes", "/app/outcomes"],
  ["Receipts", "/app/receipts"], ["Status", "/app/status"], ["Watchlist", "/app/watchlist"], ["Tag a token", "/app/check"], ["Docs and API", "/docs"],
];
let palItems = [];
let palSel = 0;
let palSeq = 0;
const isAddr = (q) => /^[A-Za-z0-9]{32,48}$/.test(q) || /^0x[0-9a-fA-F]{40}$/.test(q);
function palRender(tokens = []) {
  const q = palQ.value.trim().toLowerCase();
  const views = GO.filter(([n]) => !q || n.toLowerCase().includes(q)).map(([n, href]) => ({ group: "Go to", label: n, href }));
  const acts = [
    { group: "Actions", label: theme.get() === "dark" ? "Switch to light theme" : "Switch to dark theme", run: () => { theme.toggle(); paintTheme(); } },
    { group: "Actions", label: "Download every live tag as CSV", href: "/api/export.csv", external: true },
  ].filter((a) => !q || a.label.toLowerCase().includes(q));
  const addr = isAddr(palQ.value.trim()) ? [{ group: "Actions", label: `Tag ${palQ.value.trim().slice(0, 6)}… now`, href: `/app/check?address=${encodeURIComponent(palQ.value.trim())}` }] : [];
  const toks = tokens.map((t) => ({ group: "Tokens", token: t, label: t.symbol, run: () => openCert(t.chain, t.address) }));
  palItems = [...toks, ...addr, ...views, ...acts];
  palSel = Math.min(palSel, Math.max(0, palItems.length - 1));
  let g = "";
  palList.innerHTML = palItems.length
    ? palItems.map((it, i) => {
        const head = it.group !== g ? `<li class="pal-h" role="presentation">${esc((g = it.group))}</li>` : "";
        const body = it.token
          ? `${chip(it.token.verdict)}<b>${esc(it.token.symbol)}</b><span class="faint">${esc(it.token.name)}</span><span class="faint r">${esc(ago(it.token.certAt))}</span>`
          : `<b>${esc(it.label)}</b>`;
        return `${head}<li role="option" id="pal-${i}" data-i="${i}" aria-selected="${i === palSel}">${body}</li>`;
      }).join("")
    : `<li class="pal-empty">Nothing matches. Paste a token address to tag it.</li>`;
  palQ.setAttribute("aria-activedescendant", palItems.length ? `pal-${palSel}` : "");
  $(`#pal-${palSel}`)?.scrollIntoView({ block: "nearest" });
}
let palT;
palQ.addEventListener("input", () => {
  palSel = 0;
  palRender();
  clearTimeout(palT);
  const q = palQ.value.trim();
  if (q.length < 2) return;
  const seq = ++palSeq;
  palT = setTimeout(async () => {
    try {
      const rows = await api(`/api/feed?limit=6&q=${encodeURIComponent(q)}`);
      if (seq === palSeq) palRender(rows);
    } catch {}
  }, 160);
});
function palRun(it) {
  if (!it) return;
  pal.close();
  if (it.run) return it.run();
  if (it.external || !it.href.startsWith("/app")) return (location.href = it.href);
  history.pushState(null, "", it.href);
  route();
}
palQ.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    palSel = (palSel + (e.key === "ArrowDown" ? 1 : -1) + palItems.length) % Math.max(1, palItems.length);
    palRender(palItems.filter((x) => x.token).map((x) => x.token));
  } else if (e.key === "Enter") {
    e.preventDefault();
    palRun(palItems[palSel]);
  }
});
palList.addEventListener("click", (e) => palRun(palItems[Number(e.target.closest("[data-i]")?.dataset.i)]));
pal.addEventListener("click", (e) => { if (e.target === pal) pal.close(); });
function openPalette() {
  if (pal.open) return;
  palQ.value = "";
  palSel = 0;
  palRender();
  pal.showModal();
  palQ.focus();
}
document.addEventListener("keydown", (e) => {
  const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName ?? "") || document.activeElement?.isContentEditable;
  if ((e.key === "k" && (e.metaKey || e.ctrlKey)) || (e.key === "/" && !typing && !document.querySelector("dialog[open]"))) {
    e.preventDefault();
    openPalette();
  }
});
$("#search kbd").addEventListener("click", openPalette);


// Draw the live view from the poller's buffer. Only items that arrived since
// the page opened swing in; the rest are already hanging.
function paintLive() {
  const tagsEl = $("#live-tags");
  if (!tagsEl) return;
  tagsEl.innerHTML = live.tags.length
    ? live.tags.map((t) => tag(t, { mini: true, light: true, swing: live.fresh.has(key(t)) })).join("")
    : empty("No tags in the last three hours.", "The collector tags new Solana launches as it finds them; they will drop in here.");
  $("#live-tn").textContent = live.tags.length ? `${live.tags.length} in the last 3 hours` : "";
  $("#live-gn").textContent = live.grades.length ? `${live.grades.length} in the last 3 hours` : "";
  $("#live-grades").innerHTML = live.grades.length
    ? live.grades.map((g) => `<li class="click${live.fresh.has(key(g)) ? " fresh" : ""}" tabindex="0" data-cert="${esc(g.chain)}:${esc(g.address)}">
        ${tokCell(g)}<span class="lg-mid">${chip(g.verdict)}<span class="arrow" aria-hidden="true">→</span>${chip(g.status, `${OUTCOME[g.status]} at ${g.label}`)}</span>
        <span class="num ${g.priceMove == null ? "faint" : g.priceMove < 0 ? "down" : "up"}">${g.priceMove == null ? "no price" : esc(pct(g.priceMove))}</span><span class="faint small">${esc(ago(g.at))}</span></li>`).join("")
    : `<li>${empty("No follow-ups in the last three hours.", "Each tag is checked again 1, 6, 24 and 72 hours after it was issued.")}</li>`;
  live.fresh.clear();
}
/* ---------- Views ---------- */
const VIEWS = {
  async live() {
    view.innerHTML = `<div class="live-head"><span class="pulse" aria-hidden="true"></span><div><strong>Live wire</strong><span class="faint small" id="live-meta"></span></div><span class="faint small live-note">New tags drop in as the collector issues them. Follow-ups list every grade, dead or alive, with the move since the tag.</span></div>
      <div class="live-grid">
        <section class="panel"><div class="panel-head"><h2>Tags as they are issued</h2><span class="faint small" id="live-tn"></span></div><div class="live-tags" id="live-tags" aria-live="polite"></div></section>
        <section class="panel"><div class="panel-head"><h2>Follow-ups as they land</h2><span class="faint small" id="live-gn"></span></div><ol class="live-grades" id="live-grades" aria-live="polite"></ol></section>
      </div>`;
    paintLive(false);
    timer = setInterval(() => ($("#live-meta").textContent = live.last ? ` Updated ${ago(live.last)}, checks every 15 seconds` : ""), 1000);
  },

  async overview() {
    const [o, sb, feed, deaths] = await Promise.all([api("/api/overview"), api("/api/scoreboard"), api("/api/feed?limit=12"), api("/api/deaths?limit=8")]);
    const day = o.births.reduce((a, b) => ({ RED: a.RED + b.RED, AMBER: a.AMBER + b.AMBER, GREEN: a.GREEN + b.GREEN }), { RED: 0, AMBER: 0, GREEN: 0 });
    const n = day.RED + day.AMBER + day.GREEN;
    const graded = sb.horizons[0].graded;
    const dead = sb.horizons.reduce((m, h) => Math.max(m, h.all.dead), 0);
    const best = [...sb.horizons].reverse().find((h) => h.lift != null);
    const p = o.status.plan;
    const firstDue = feed.length ? Math.min(...feed.filter((t) => !t.latest).map((t) => t.certAt + 3600e3)) : null;
    $("#n-registry").textContent = int(sb.total);
    view.innerHTML = `
    <div class="grid k4">
      <div class="panel kpi"><div class="l">Tagged, last 24 hours</div><div class="v">${int(n)}</div>
        <div class="splitbar">${["RED", "AMBER", "GREEN"].map((v) => `<i style="width:${n ? (day[v] / n) * 100 : 0}%;background:var(--${v === "AMBER" ? "amber" : v.toLowerCase()})" title="${WORD[v]} ${day[v]}"></i>`).join("")}</div>
        <div class="d">Red ${int(day.RED)}, Amber ${int(day.AMBER)}, Green ${int(day.GREEN)}</div></div>
      <div class="panel kpi"><div class="l">Graded at 1 hour</div><div class="v">${int(graded)}</div><div class="d">${dead ? `${int(dead)} found dead so far` : firstDue && isFinite(firstDue) ? `Next grade ${inFuture(firstDue)}` : "Waiting for the first follow-up"}</div></div>
      <div class="panel kpi"><div class="l">Red died vs Green</div><div class="v">${best ? `${best.lift.toFixed(1)}×` : "–"}</div><div class="d">${best ? `as often, at the ${esc(best.label)} check` : "Needs graded Reds and Greens"}</div></div>
      <div class="panel kpi"><div class="l">Credits today</div><div class="v">${int(p?.usedToday ?? o.status.creditsToday)}</div><div class="d">${p ? `of ${int(p.dailyAllowance)} paced for today` : `of ${int(o.status.dailyBudget)} budget`}</div></div>
    </div>
    <div class="grid c2" style="margin-top:16px">
      <div class="panel"><div class="panel-head"><h2>Tags per hour</h2><span class="legend"><span style="--c:var(--red)">Red</span><span style="--c:var(--amber)">Amber</span><span style="--c:var(--green)">Green</span></span></div>${birthsChart(o.births, { height: 200 })}</div>
      <div class="panel"><div class="panel-head"><h2>Latest outcomes</h2><a href="/app/outcomes">All outcomes</a></div>
        ${deaths.length ? `<div class="table-wrap"><table class="t compact"><tbody>${deaths.slice(0, 6).map((d) => `<tr class="click" tabindex="0" data-cert="${esc(d.chain)}:${esc(d.address)}"><td>${tokCell(d)}</td><td>${chip(d.verdict)}</td><td>${chip(d.status, `${OUTCOME[d.status]} by ${d.foundAt}`)}</td></tr>`).join("")}</tbody></table></div>`
        : empty("No deaths recorded yet.", `Every tag is checked again 1 hour after it was issued.${firstDue && isFinite(firstDue) ? ` The next check is ${esc(inFuture(firstDue))}.` : ""}`)}</div>
    </div>
    <div class="panel" style="margin-top:16px"><div class="panel-head"><h2>Latest tags</h2><a href="/app/registry">Open the registry</a></div>
      <div class="tag-strip">${feed.map((t) => tag(t, { mini: true, light: true })).join("") || empty("No tags yet.", "The collector issues the first ones within minutes of starting.")}</div></div>`;
    timer = setInterval(() => location.pathname.replace(/\/$/, "") === "/app" && VIEWS.overview(), 60_000);
  },

  async registry() {
    const qs = new URLSearchParams({ limit: 50, offset: state.offset });
    if (state.verdict) qs.set("verdict", state.verdict);
    if (state.q) qs.set("q", state.q);
    $("#q").value = state.q;
    const [rows, sb] = await Promise.all([api(`/api/feed?${qs}`), api("/api/scoreboard")]);
    $("#n-registry").textContent = int(sb.total);
    const btn = (v, l) => `<button type="button" data-v="${v}" aria-pressed="${state.verdict === v}">${l}</button>`;
    view.innerHTML = `<div class="filters"><div class="seg-f" role="group" aria-label="Filter by tag">${btn("", "All")}${btn("RED", "Red")}${btn("AMBER", "Amber")}${btn("GREEN", "Green")}</div>
      ${state.q ? `<span class="chip PENDING">Search: ${esc(state.q)}</span><button class="icon-btn" id="clear-q">Clear search</button>` : ""}
      <span class="faint small" style="margin-left:auto">Tokens under 6 hours old with $1k+ liquidity, tagged by the collector</span>
      <a class="btn small-btn" href="/api/export.csv${state.verdict ? `?verdict=${state.verdict}` : ""}" download>Export CSV</a></div>
      <div class="panel" style="padding:0 20px 20px"><div class="table-wrap" style="margin:0 -20px -20px">${rows.length ? `<table class="t">${tokenHead}<tbody>${rows.map(tokenRow).join("")}</tbody></table>` : `<div style="padding:20px">${empty("No tokens match.", "Try another filter, or tag the address yourself.")}</div>`}</div></div>
      <div class="more">${state.offset ? '<button class="btn" id="prev">Newer</button>' : ""}${rows.length === 50 ? '<button class="btn" id="next">Older</button>' : ""}</div>`;
    view.querySelectorAll(".seg-f button").forEach((b) => b.addEventListener("click", () => { state = { ...state, verdict: b.dataset.v, offset: 0 }; VIEWS.registry(); }));
    $("#clear-q")?.addEventListener("click", () => { state = { ...state, q: "", offset: 0 }; VIEWS.registry(); });
    $("#next")?.addEventListener("click", () => { state.offset += 50; VIEWS.registry(); scrollTo(0, 0); });
    $("#prev")?.addEventListener("click", () => { state.offset = Math.max(0, state.offset - 50); VIEWS.registry(); scrollTo(0, 0); });
  },

  async check() {
    view.innerHTML = `<div class="check">
      <div class="panel"><h2>Tag any token now</h2><p class="sub">Four live CoinMarketCap calls: token detail, security scan, pools and top holders. Takes about ten seconds.</p>
        <form id="check-form">
          <fieldset style="border:0;padding:0;margin:0;display:grid;gap:8px"><legend style="font-size:13.5px;font-weight:500;margin-bottom:8px">Chain</legend>
          <div class="chains">${["solana", "bsc", "base", "ethereum"].map((c) => `<label><input type="radio" name="chain" value="${c}"${c === (new URLSearchParams(location.search).get("chain") ?? "solana") ? " checked" : ""}><span>${c === "bsc" ? "BSC" : c[0].toUpperCase() + c.slice(1)}</span></label>`).join("")}</div></fieldset>
          <label for="addr">Token address</label>
          <input class="input" id="addr" name="address" required autocomplete="off" spellcheck="false" placeholder="e.g. 7xKX…pump or 0x…" value="${esc(new URLSearchParams(location.search).get("address") ?? "")}">
          <button class="btn primary" type="submit" style="justify-content:center">Tag this token</button>
          <p class="err" id="check-err" role="alert"></p>
          <p class="small muted" style="margin:0">Tags made on request are shown here and on their own page, but are not counted on the scoreboard, so nobody can pad it.</p>
        </form></div>
      <div id="check-out">${empty("The certificate appears here.", "Paste an address from pump.fun, DexScreener or a block explorer.")}</div></div>`;
    $("#check-form").addEventListener("submit", async (e) => {
      e.preventDefault();
      const f = new FormData(e.target);
      const btn = e.target.querySelector("button");
      $("#check-err").textContent = "";
      btn.disabled = true;
      btn.textContent = "Calling CoinMarketCap…";
      $("#check-out").innerHTML = `<div class="panel"><ul class="steps-live"><li class="on">Reading token detail, security scan, pools and holders</li></ul></div>`;
      try {
        const t = await api("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ chain: f.get("chain"), address: f.get("address") }) });
        const full = await api(`/api/token/${encodeURIComponent(t.chain)}/${encodeURIComponent(t.address)}`);
        $("#check-out").innerHTML = `<div class="panel-head" style="margin-bottom:12px"><h2 style="font:600 16px var(--body)">${esc(full.symbol)} tagged ${esc(WORD[full.verdict])}</h2><a href="${certUrl(full)}">Open the shareable page</a></div>${certificate(full)}`;
        toast(`${full.symbol} tagged ${WORD[full.verdict]}`);
      } catch (err) {
        $("#check-out").innerHTML = empty("No certificate.", "See the message on the left.");
        $("#check-err").textContent = err.status === 502 ? `CoinMarketCap did not return this token: ${err.message}` : err.message;
      } finally {
        btn.disabled = false;
        btn.textContent = "Tag this token";
      }
    });
  },

  async scoreboard() {
    const sb = await api("/api/scoreboard");
    const hz = sb.horizons;
    const pick = state.hz && hz.find((h) => h.label === state.hz) ? state.hz : (hz.find((h) => h.graded > 0) ?? hz[0]).label;
    const h = hz.find((x) => x.label === pick);
    const btn = (x) => `<button type="button" data-h="${x.label}" aria-pressed="${x.label === pick}">${x.label} <span class="faint">${int(x.graded)}</span></button>`;
    const row = (v) => { const b = h.byVerdict[v]; return `<tr><td>${chip(v)}</td><td class="r num">${int(sb.births[v] ?? 0)}</td><td class="r num">${int(b.n)}</td><td class="r num">${int(b.alive)}</td><td class="r num">${int(b.died)}</td><td class="r num">${int(b.rugged)}</td><td class="r num">${int(b.vanished)}</td><td class="r num"><strong>${rateCi(b)}</strong></td></tr>`; };
    const P = h.policy;
    const bar = (label, r, cls, note) => `<div class="pbar"><div class="pbar-l"><span>${label}</span><strong>${r == null ? "–" : `${rate(r)} died`}</strong></div><div class="pbar-t"><i class="${cls}" style="width:${r == null ? 0 : r * 100}%"></i></div><div class="faint small">${note}</div></div>`;
    const R = h.byVerdict.RED, G = h.byVerdict.GREEN;
    const overlap = R.ci && G.ci && R.ci[0] <= G.ci[1];
    view.innerHTML = `<div class="filters"><div class="seg-f" role="group" aria-label="Follow-up">${hz.map(btn).join("")}</div>
      <span class="faint small" style="margin-left:auto">${int(sb.total)} live tags since ${esc(stamp(sb.since))}</span><a class="btn small-btn" href="/api/export.csv" download>Export CSV</a></div>
      <div class="grid c2">
        <div class="panel"><div class="panel-head"><h2>How many were still alive</h2><span class="legend"><span style="--c:var(--red)">Red</span><span style="--c:var(--amber)">Amber</span><span style="--c:var(--green)">Green</span></span></div>
          <p class="sub">Share of tokens alive at each follow-up, by the tag they got. The shaded band is the 95% range: wide bands mean few tokens so far. Each point counts only tokens old enough to have reached it.</p>
          ${survivalChart(hz)}</div>
        <div class="panel"><h2>If you had followed the tags</h2><p class="sub">Every live tag graded at ${esc(h.label)}, bought blind versus filtered by its tag.</p>
          ${P ? `<div class="pbars">${bar("Bought everything", h.all.deathRate, "all", `${int(h.all.n)} tokens`)}
            ${bar("Skipped every Red", P.skipRed.deathRate, "amber", `Avoided ${rate(P.skipRed.deathsAvoided)} of the deaths; missed ${rate(P.skipRed.survivorsMissed)} of the survivors`)}
            ${bar("Bought only Greens", P.onlyGreen.deathRate, "green", `Avoided ${rate(P.onlyGreen.deathsAvoided)} of the deaths; kept ${rate(P.onlyGreen.survivorsKept)} of the survivors`)}</div>
            <p class="small faint" style="margin:14px 0 0">Most new tokens die whatever their tag. The tags do not find winners; they cut how often you hold a dead one.</p>`
          : empty(`No tokens have reached the ${h.label} check yet.`, "This fills in as follow-ups land.")}</div>
      </div>
      <div class="grid c2" style="margin-top:16px">
        <div class="panel"><h2>Death rate by tag, at ${esc(h.label)}</h2><p class="sub">Died: price down 80%+ or under $1k liquidity. Rugged: a creator-controlled pool lost 90% of its liquidity. Vanished: CoinMarketCap no longer returns it. The small range is the 95% interval.</p>
          <div class="table-wrap"><table class="t"><thead><tr><th>Tag</th><th class="r">Tagged</th><th class="r">Graded</th><th class="r">Alive</th><th class="r">Died</th><th class="r">Rugged</th><th class="r">Vanished</th><th class="r">Dead</th></tr></thead><tbody>${["RED", "AMBER", "GREEN"].map(row).join("")}</tbody></table></div></div>
        <div class="panel kpi"><div class="l">Red died this many times as often as Green</div><div class="v" style="font-size:56px">${h.lift != null ? `${h.lift.toFixed(2)}×` : "–"}</div>
          <div class="d">${h.graded ? `${int(h.graded)} tokens graded at ${esc(h.label)}. ${overlap ? "The 95% ranges for Red and Green still overlap, so treat this as early." : "The 95% ranges for Red and Green do not overlap."}` : `No tokens have reached the ${esc(h.label)} check yet.`}</div></div>
      </div>
      <div class="panel" style="margin-top:16px"><h2>Which signals predicted death</h2><p class="sub">For each reason the rules can give: the death rate of tokens that had it versus those that did not. Signals seen on fewer than 3 graded tokens are left out. <a href="/docs#rules">What each signal means</a></p>
        ${h.signals.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Signal</th><th>Example</th><th class="r">Tokens with it</th><th class="r">Dead with it</th><th class="r">Dead without it</th><th class="r">Ratio</th></tr></thead><tbody>${h.signals.map((s) => `<tr><td><code>${esc(s.id)}</code></td><td><div class="reason">${esc(s.example)}</div></td><td class="r num">${int(s.with.n)}</td><td class="r num">${rateCi(s.with)}</td><td class="r num">${rateCi(s.without)}</td><td class="r num"><strong>${s.lift != null ? `${s.lift.toFixed(2)}×` : "–"}</strong></td></tr>`).join("")}</tbody></table></div>`
        : empty("Not enough graded tokens yet.", "This table fills in as follow-ups land.")}</div>`;
    view.querySelectorAll("[data-h]").forEach((b) => b.addEventListener("click", () => { state.hz = b.dataset.h; VIEWS.scoreboard(); }));
  },

  async outcomes() {
    const rows = await api("/api/deaths?limit=200");
    $("#n-outcomes").textContent = rows.length ? int(rows.length) : "";
    view.innerHTML = `<div class="panel" style="padding:0 20px 20px"><div class="panel-head" style="padding-top:20px"><h2>Tokens found dead</h2><span class="faint small">The first follow-up at which each was not alive</span></div>
      ${rows.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Token</th><th>Tag it got</th><th>Outcome</th><th class="r">Price since tag</th><th class="r">Liquidity at tag</th><th class="r">Liquidity now</th><th>Main reason</th><th>Receipt</th></tr></thead><tbody>${rows.map((d) => `<tr class="click" tabindex="0" data-cert="${esc(d.chain)}:${esc(d.address)}"><td>${tokCell(d)}</td><td>${chip(d.verdict)}</td><td>${chip(d.status, `${OUTCOME[d.status]} by ${d.foundAt}`)}</td><td class="r num ${d.priceMove < 0 ? "down" : "up"}">${esc(pct(d.priceMove))}</td><td class="r num">${esc(usd(d.liq0))}</td><td class="r num">${esc(usd(d.liq))}</td><td><div class="reason">${esc(d.topReason ?? "No warning signs")}</div></td><td>${d.receiptId ? `<button class="rcpt" data-receipt="${esc(d.receiptId)}">${esc(d.receiptId)}</button>` : ""}</td></tr>`).join("")}</tbody></table></div>`
      : empty("No deaths recorded yet.", "Each tag is checked again at 1, 6, 24 and 72 hours. Dead tokens show up here with the receipt that proved it.")}</div>`;
  },

  async receipts() {
    const [st, rows] = await Promise.all([api("/api/status"), api(`/api/receipts?limit=200${state.ep ? `&endpoint=${encodeURIComponent(state.ep)}` : ""}`)]);
    view.innerHTML = `<div class="filters"><label class="sr" for="ep">Endpoint</label><select class="input" id="ep" style="width:auto"><option value="">All endpoints</option>${st.endpoints.map((e) => `<option value="${esc(e.endpoint)}"${state.ep === e.endpoint ? " selected" : ""}>${esc(e.endpoint)} (${int(e.calls)})</option>`).join("")}</select>
      <span class="faint small" style="margin-left:auto">${int(st.calls)} CoinMarketCap responses stored, refusals included</span></div>
      <div class="panel" style="padding:0 20px 20px"><div class="table-wrap" style="margin:0 -20px -20px"><table class="t"><thead><tr><th>Hash</th><th>Endpoint</th><th>Params</th><th class="r">HTTP</th><th class="r">error_code</th><th class="r">Credits</th><th class="r">Size</th><th>When</th></tr></thead><tbody>
      ${rows.map((r) => `<tr class="click" tabindex="0" data-receipt="${esc(r.id)}"><td><code>${esc(r.id)}</code></td><td>${esc(r.method)} ${esc(r.endpoint)}</td><td><div class="reason" style="max-width:260px"><code>${esc(JSON.stringify(r.params))}</code></div></td><td class="r num">${esc(r.http)}</td><td class="r num ${r.error_code !== "0" ? "down" : ""}">${esc(r.error_code)}</td><td class="r num">${esc(r.credits)}</td><td class="r num">${int(Math.round(r.bytes / 1024))} kB</td><td class="faint">${esc(ago(r.at))}</td></tr>`).join("")}</tbody></table></div></div>`;
    $("#ep").addEventListener("change", (e) => { state.ep = e.target.value; VIEWS.receipts(); });
  },

  async watchlist() {
    const ids = watch.list();
    if (!ids.length) {
      view.innerHTML = `<div class="panel watch-empty"><div>${tag({ chain: "solana", address: "x", symbol: "Your token", name: "Star it from its certificate", verdict: "AMBER", risk: null, reasons: ["Each follow-up shows up here", "A notice pops up when one lands"], certAt: Date.now() - 20 * 60e3, ageAtCertMin: 3 }, { mini: true, light: true, link: false })}</div>
        <div><h2>Nothing on your watchlist yet</h2><p class="sub">Open any certificate and press Watch. You will see its 1, 6, 24 and 72 hour follow-ups here, and a notice whenever one of them lands while the dashboard is open.</p>
        <p class="small faint">Kept in this browser only. No account, nothing sent anywhere.</p><a class="btn primary" href="/app/registry">Browse the registry</a></div></div>`;
      return;
    }
    const rows = await api(`/api/tokens?ids=${encodeURIComponent(ids.join(","))}`);
    const byId = Object.fromEntries(rows.map((t) => [`${t.chain}:${t.address}`, t]));
    const now = Date.now();
    const cell = (t, label, d) => {
      const c = (t.checks ?? []).find((x) => x.label === label);
      if (c) return `${chip(c.status, `${OUTCOME[c.status]}`)}<small class="ci">${t.price0 && c.price != null ? esc(pct(c.price / t.price0 - 1)) : "no price"}</small>`;
      return `<span class="faint small">${t.certAt + d > now ? esc(inFuture(t.certAt + d, now)) : "due now"}</span>`;
    };
    view.innerHTML = `<div class="filters"><span class="faint small">${int(ids.length)} watched in this browser. Grades land here as the collector makes them.</span></div>
      <div class="panel" style="padding:0 20px 20px"><div class="table-wrap" style="margin:0 -20px -20px"><table class="t"><thead><tr><th>Token</th><th>Tag</th><th>Tagged</th>${HORIZONS.map(([l]) => `<th>${l}</th>`).join("")}<th></th></tr></thead><tbody>
      ${ids.map((id) => { const t = byId[id]; if (!t) return `<tr><td colspan="8" class="faint">${esc(id.split(":")[1]?.slice(0, 8))}… is no longer on record</td><td>${starBtn({ chain: id.split(":")[0], address: id.split(":")[1] })}</td></tr>`;
        return `<tr class="click" tabindex="0" data-cert="${esc(t.chain)}:${esc(t.address)}"><td>${tokCell(t)}</td><td>${chip(t.verdict)}</td><td class="faint">${esc(ago(t.certAt))}</td>${HORIZONS.map(([l, d]) => `<td>${cell(t, l, d)}</td>`).join("")}<td class="r">${starBtn(t)}</td></tr>`; }).join("")}
      </tbody></table></div></div>`;
  },

  async status() {
    const s = await api("/api/status");
    const p = s.plan;
    const scr = s.screened ?? {};
    view.innerHTML = `<div class="grid k4">
      <div class="panel kpi"><div class="l">Collector</div><div class="v" style="font-size:26px">${s.healthy ? '<span class="ok-dot">Running</span>' : '<span class="no-dot">Quiet</span>'}</div><div class="d">Last CoinMarketCap call ${s.lastCallAt ? esc(ago(s.lastCallAt)) : "never"}</div></div>
      <div class="panel kpi"><div class="l">Last tag issued</div><div class="v" style="font-size:26px">${s.lastCertAt ? esc(ago(s.lastCertAt)) : "–"}</div><div class="d">${s.lastCertAt ? esc(stamp(s.lastCertAt)) : ""}</div></div>
      <div class="panel kpi"><div class="l">Launches screened</div><div class="v">${int(Object.values(scr).reduce((a, b) => a + b, 0))}</div><div class="d">${int(scr.certified ?? 0)} tagged, ${int(scr.too_old ?? 0)} too old, ${int(scr.stillborn ?? 0)} already dead</div></div>
      <div class="panel kpi"><div class="l">API calls stored</div><div class="v">${int(s.calls)}</div><div class="d">${int(s.creditsMonth)} credits this month</div></div>
    </div>
    <div class="grid c2e" style="margin-top:16px">
      <div class="panel"><h2>Credit budget</h2><p class="sub">Spending is paced from the key's real usage (<code>/v1/key/info</code>, free) so the collector can run all month.</p>
        ${p ? `<div class="small muted">This month: ${int(p.usedMonth)} of ${int(p.limitMonthly)} credits</div><div class="meter"><i style="width:${(p.usedMonth / p.limitMonthly) * 100}%"></i></div>
        <div class="small muted" style="margin-top:16px">Today: ${int(p.usedToday)} used, ${int(p.allowedSoFar)} allowed by now, ${int(p.dailyAllowance)} for the whole day</div><div class="meter"><i style="width:${Math.min(100, (p.usedToday / Math.max(1, p.dailyAllowance)) * 100)}%"></i><b style="left:${Math.min(100, (p.allowedSoFar / Math.max(1, p.dailyAllowance)) * 100)}%" title="allowed by now"></b></div>
        <p class="small faint" style="margin:14px 0 0">Plan resets ${esc(stamp(p.resetAt))}. Rate limit ${int(p.ratePerMinute)} calls a minute. Usage checked ${esc(ago(p.fetchedAt))}.</p>` : empty("Plan usage unavailable.", "The server has no API key, or /v1/key/info did not answer.")}</div>
      <div class="panel"><h2>Endpoints on this plan</h2><p class="sub">What the key can and cannot call, learned from real responses. 1006 means the plan does not include the endpoint.</p>
        <div class="table-wrap"><table class="t"><thead><tr><th>Endpoint</th><th class="r">Calls</th><th class="r">Credits</th><th>Available</th></tr></thead><tbody>${s.endpoints.map((e) => `<tr><td><code>${esc(e.method)} ${esc(e.endpoint.replace("/v1/", ""))}</code></td><td class="r num">${int(e.calls)}</td><td class="r num">${int(e.credits)}</td><td>${e.ok ? '<span class="ok-dot">Yes</span>' : e.locked ? '<span class="no-dot">No, plan refuses (1006)</span>' : '<span class="faint">Errors only</span>'}</td></tr>`).join("")}</tbody></table></div></div>
    </div>`;
  },
};

route();
