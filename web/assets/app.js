import { api, esc, tag, chip, usd, pct, rate, int, ago, inFuture, clock, stamp, WORD, OUTCOME, MARK, certUrl, birthsChart, certificate, wireReceipts, toast } from "./common.js";

document.querySelectorAll("[data-mark]").forEach((e) => (e.outerHTML = MARK));
const ICONS = {
  overview: '<path d="M3 3h6v8H3zM11 3h6v5h-6zM11 10h6v7h-6zM3 13h6v4H3z"/>',
  registry: '<path d="M3 5h14M3 10h14M3 15h14"/>',
  scoreboard: '<path d="M4 16V9M10 16V4M16 16v-5"/>',
  outcomes: '<path d="M10 3v14M5 8h10"/>',
  receipts: '<path d="M5 2h10v16l-2.5-1.5L10 18l-2.5-1.5L5 18zM8 7h4M8 10h4"/>',
  status: '<circle cx="10" cy="10" r="6"/><path d="M10 7v3l2 2"/>',
};
document.querySelectorAll("[data-view]").forEach((a) => (a.querySelector(".ic").innerHTML = `<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[a.dataset.view]}</svg>`));

const $ = (s, r = document) => r.querySelector(s);
const view = $("#view");
const TITLES = { overview: "Overview", registry: "Registry", check: "Tag a token", scoreboard: "Scoreboard", outcomes: "Outcomes", receipts: "Receipts", status: "Status" };
let timer = null;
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
  $("#drawer-open").href = certUrl({ chain, address });
  drawer.showModal();
  try {
    const t = await api(`/api/token/${encodeURIComponent(chain)}/${encodeURIComponent(address)}`);
    $("#drawer-title").textContent = `${t.symbol} certificate`;
    $("#drawer-body").innerHTML = certificate(t);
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

/* ---------- Views ---------- */
const VIEWS = {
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
        ${deaths.length ? `<div class="table-wrap"><table class="t"><tbody>${deaths.slice(0, 6).map((d) => `<tr class="click" tabindex="0" data-cert="${esc(d.chain)}:${esc(d.address)}"><td>${tokCell(d)}</td><td>${chip(d.verdict)}</td><td>${chip(d.status, `${OUTCOME[d.status]} by ${d.foundAt}`)}</td></tr>`).join("")}</tbody></table></div>`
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
      <span class="faint small" style="margin-left:auto">Tokens under 6 hours old with $1k+ liquidity, tagged by the collector</span></div>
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
          <div class="chains">${["solana", "bsc", "base", "ethereum"].map((c, i) => `<label><input type="radio" name="chain" value="${c}"${i ? "" : " checked"}><span>${c === "bsc" ? "BSC" : c[0].toUpperCase() + c.slice(1)}</span></label>`).join("")}</div></fieldset>
          <label for="addr">Token address</label>
          <input class="input" id="addr" name="address" required autocomplete="off" spellcheck="false" placeholder="e.g. 7xKX…pump or 0x…">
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
    const row = (v) => { const b = h.byVerdict[v]; return `<tr><td>${chip(v)}</td><td class="r num">${int(sb.births[v] ?? 0)}</td><td class="r num">${int(b.n)}</td><td class="r num">${int(b.alive)}</td><td class="r num">${int(b.died)}</td><td class="r num">${int(b.rugged)}</td><td class="r num">${int(b.vanished)}</td><td class="r num"><strong>${b.n ? rate(b.deathRate) : "–"}</strong></td></tr>`; };
    view.innerHTML = `<div class="filters"><div class="seg-f" role="group" aria-label="Follow-up">${hz.map(btn).join("")}</div><span class="faint small" style="margin-left:auto">${int(sb.total)} live tags since ${esc(stamp(sb.since))}</span></div>
      <div class="grid c2">
        <div class="panel"><h2>Death rate by tag, at ${esc(h.label)}</h2><p class="sub">Died: price down 80%+ or under $1k liquidity. Rugged: a creator-controlled pool lost 90% of its liquidity. Vanished: CoinMarketCap no longer returns it.</p>
          <div class="table-wrap"><table class="t"><thead><tr><th>Tag</th><th class="r">Tagged</th><th class="r">Graded</th><th class="r">Alive</th><th class="r">Died</th><th class="r">Rugged</th><th class="r">Vanished</th><th class="r">Dead</th></tr></thead><tbody>${["RED", "AMBER", "GREEN"].map(row).join("")}</tbody></table></div></div>
        <div class="panel kpi"><div class="l">Red died this many times as often as Green</div><div class="v" style="font-size:56px">${h.lift != null ? `${h.lift.toFixed(1)}×` : "–"}</div>
          <div class="d">${h.graded ? `${int(h.graded)} tokens graded at ${esc(h.label)}. All tags combined: ${rate(h.all.deathRate)} dead.` : `No tokens have reached the ${esc(h.label)} check yet.`}</div></div>
      </div>
      <div class="panel" style="margin-top:16px"><h2>Which signals predicted death</h2><p class="sub">For each reason the rules can give: the death rate of tokens that had it versus those that did not. Signals seen on fewer than 3 graded tokens are left out.</p>
        ${h.signals.length ? `<div class="table-wrap"><table class="t"><thead><tr><th>Signal</th><th>Example</th><th class="r">Tokens with it</th><th class="r">Dead with it</th><th class="r">Dead without it</th><th class="r">Ratio</th></tr></thead><tbody>${h.signals.map((s) => `<tr><td><code>${esc(s.id)}</code></td><td><div class="reason">${esc(s.example)}</div></td><td class="r num">${int(s.with.n)}</td><td class="r num">${rate(s.with.deathRate)}</td><td class="r num">${rate(s.without.deathRate)}</td><td class="r num"><strong>${s.lift != null ? `${s.lift.toFixed(1)}×` : "–"}</strong></td></tr>`).join("")}</tbody></table></div>`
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
