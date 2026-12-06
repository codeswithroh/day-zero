// Shared helpers for every page: API access, formatting, and the triage tag.
// Token names and symbols come from the open internet, so every string that
// reaches innerHTML goes through esc().

export const api = async (path, init) => {
  const r = await fetch(path, init);
  const body = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(body.error || `HTTP ${r.status}`), { status: r.status });
  return body;
};

export const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

export const usd = (n) => {
  if (n == null || !isFinite(n)) return "–";
  const a = Math.abs(n);
  if (a >= 1e9) return `$${(n / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `$${(n / 1e3).toFixed(1)}k`;
  if (a >= 1) return `$${n.toFixed(0)}`;
  return `$${n.toPrecision(2)}`;
};
export const pct = (x, digits = 0) => (x == null || !isFinite(x) ? "–" : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x * 100).toFixed(digits)}%`);
export const rate = (x) => (x == null ? "–" : `${Math.round(x * 100)}%`);
export const int = (n) => (n == null ? "–" : Number(n).toLocaleString("en-US"));
export const short = (a) => (a && a.length > 12 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a ?? "");

export function ago(ms, now = Date.now()) {
  const s = Math.max(0, Math.round((now - ms) / 1000));
  if (s < 60) return `${s}s ago`;
  const m = Math.round(s / 60);
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 48) return `${h} h ago`;
  return `${Math.round(h / 24)} days ago`;
}
export function inFuture(ms, now = Date.now()) {
  const m = Math.round((ms - now) / 60000);
  if (m <= 0) return "due now";
  if (m < 60) return `in ${m} min`;
  return `in ${Math.floor(m / 60)} h ${m % 60} min`;
}
export const clock = (ms) => new Date(ms).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
export const stamp = (ms) => new Date(ms).toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });

export const WORD = { RED: "Red", AMBER: "Amber", GREEN: "Green" };
export const MEANS = {
  RED: "Likely to die or be dumped on buyers",
  AMBER: "Warning signs, or too early to tell",
  GREEN: "We looked and found nothing alarming",
};
export const OUTCOME = { DIED: "Died", RUGGED: "Rugged", VANISHED: "Vanished", ALIVE: "Alive" };
export const HORIZONS = [
  ["1h", 3600e3],
  ["6h", 6 * 3600e3],
  ["24h", 24 * 3600e3],
  ["72h", 72 * 3600e3],
];
export const certUrl = (t) => `/t/${encodeURIComponent(t.chain)}/${encodeURIComponent(t.address)}`;

// What the tear-off strip says: the outcome once known, otherwise the next follow-up.
export function stripOf(t, now = Date.now()) {
  const st = t.status ?? t.latest?.status ?? null;
  const label = t.foundAt ?? t.latest?.label ?? null;
  const move = t.priceMove ?? (t.price0 && t.latest?.price != null ? t.latest.price / t.price0 - 1 : null);
  if (st && st !== "ALIVE") return { kind: "dead", text: `${OUTCOME[st] ?? st} by ${label}`, move };
  if (st === "ALIVE") return { kind: "alive", text: `Alive at ${label}`, move };
  if (t.certAt) {
    const next = HORIZONS.find(([, d]) => t.certAt + d > now);
    if (next) return { kind: "pending", text: `First follow-up ${inFuture(t.certAt + next[1], now)}` };
  }
  return { kind: "pending", text: "Follow-up pending" };
}

export function reasonTexts(t, n = 3) {
  if (t.topReason) return [t.topReason];
  return (t.reasons ?? [])
    .filter((r) => r.kind !== "ok" || (t.reasons ?? []).every((x) => x.kind === "ok" || x.kind === "info"))
    .filter((r) => r.id !== "launchpad")
    .slice(0, n)
    .map((r) => r.text);
}

export function ageText(t) {
  if (t.ageAtCertMin == null) return "Tagged on request";
  const m = t.ageAtCertMin;
  return `Tagged ${m < 1 ? "under a minute" : m < 90 ? `${m} min` : `${Math.round(m / 60)} h`} after launch`;
}

// The triage tag. opts: { mini, swing, link, hung, reasons }
export function tag(t, opts = {}) {
  const s = stripOf(t);
  const reasons = opts.reasons ?? reasonTexts(t, opts.mini ? 2 : 3);
  const el = opts.link === false ? "div" : "a";
  const href = opts.link === false ? "" : ` href="${certUrl(t)}"`;
  const logo = t.logo ? `<img class="logo" src="${esc(t.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : `<span class="logo" aria-hidden="true"></span>`;
  const move = s.move != null ? `<span class="move">${pct(s.move)}</span>` : "";
  return `<div class="tag-wrap${opts.light ? " on-light" : ""}">${opts.hung ? '<span class="string" aria-hidden="true"></span>' : ""}
  <${el} class="tag ${esc(t.verdict)}${opts.mini ? " mini" : ""}${opts.swing ? " swing" : ""}"${href} aria-label="${esc(WORD[t.verdict])} tag for ${esc(t.symbol)}">
    <span class="hole" aria-hidden="true"></span>
    <div class="band"><span class="word">${esc(WORD[t.verdict] ?? t.verdict)}</span>${t.risk != null ? `<span class="risk">risk ${esc(t.risk)}<br>of 100</span>` : ""}</div>
    <div class="who">${logo}<div><div class="sym">${esc(t.symbol)}</div><div class="name">${esc(t.name)}</div></div></div>
    <div class="when">${esc(ageText(t))}${t.certAt ? `, ${esc(stamp(t.certAt))}` : ""}</div>
    <ul>${reasons.map((r) => `<li>${esc(r)}</li>`).join("")}</ul>
    <div class="strip ${s.kind}"><span${s.kind === "pending" ? ' class="pending"' : ""}>${esc(s.text)}</span>${move}</div>
  </${el}></div>`;
}

export function chip(v, text) {
  return `<span class="chip ${esc(v)}">${esc(text ?? WORD[v] ?? OUTCOME[v] ?? v)}</span>`;
}

// Syntax-coloured JSON for receipts.
export function jsonHtml(v) {
  const s = esc(JSON.stringify(v, null, 2));
  return s.replace(/(&quot;(?:[^&]|&(?!quot;))*?&quot;)(\s*:)?|\b(-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)\b/g, (m, str, colon, num) =>
    str ? `<span class="${colon ? "k" : "s"}">${str}</span>${colon ?? ""}` : `<span class="n">${num}</span>`,
  );
}

// Stacked bars of births per hour, by verdict. Plain SVG, no library.
export function birthsChart(rows, { height = 180 } = {}) {
  const w = 720;
  const pad = { l: 28, r: 6, t: 8, b: 22 };
  const max = Math.max(1, ...rows.map((r) => r.RED + r.AMBER + r.GREEN));
  const bw = (w - pad.l - pad.r) / rows.length;
  const y = (v) => pad.t + (height - pad.t - pad.b) * (1 - v / max);
  const colors = { GREEN: "var(--green)", AMBER: "var(--amber)", RED: "var(--red)" };
  let bars = "";
  rows.forEach((r, i) => {
    let acc = 0;
    for (const k of ["GREEN", "AMBER", "RED"]) {
      if (!r[k]) continue;
      const y0 = y(acc), y1 = y(acc + r[k]);
      bars += `<rect x="${pad.l + i * bw + 1.5}" y="${y1}" width="${Math.max(1, bw - 3)}" height="${y0 - y1}" fill="${colors[k]}"><title>${clock(r.hour)}: ${r[k]} ${WORD[k]}</title></rect>`;
      acc += r[k];
    }
  });
  const ticks = [0, Math.round(max / 2), max].map((v) => `<text x="${pad.l - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text><line x1="${pad.l}" x2="${w - pad.r}" y1="${y(v)}" y2="${y(v)}" />`).join("");
  const labels = rows.map((r, i) => (i % 4 === 0 ? `<text x="${pad.l + i * bw + bw / 2}" y="${height - 6}" text-anchor="middle">${clock(r.hour)}</text>` : "")).join("");
  return `<svg class="chart" viewBox="0 0 ${w} ${height}" role="img" aria-label="Tokens tagged per hour, by colour">${ticks}${bars}${labels}</svg>`;
}

export function toast(msg) {
  let el = document.querySelector(".toast");
  if (!el) {
    el = document.createElement("div");
    el.className = "toast";
    el.setAttribute("role", "status");
    document.body.append(el);
  }
  el.textContent = msg;
  el.classList.add("show");
  clearTimeout(el._t);
  el._t = setTimeout(() => el.classList.remove("show"), 3200);
}

export const ARROW = `<svg class="arrow-svg" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M3 8h10M9 4l4 4-4 4"/></svg>`;
export const MARK = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h12l4 4v16H2V6z" fill="currentColor"/><circle cx="12" cy="6.5" r="2" fill="var(--mark-hole, #fff)"/><rect x="2" y="15" width="20" height="3" fill="var(--mark-band, #16c784)"/></svg>`;

const KIND = { hard: "Hard stop", risk: "Risk", info: "Note", ok: "Checked" };

// The full certificate: tag, reasons with their CMC fields, facts, follow-ups, receipts.
export function certificate(t) {
  const f = t.facts ?? {};
  const h = f.holders ?? {};
  const p = f.pool ?? {};
  const a = f.activity1h;
  const pc = (v) => (v == null ? "–" : `${Number(v).toFixed(1)}%`);
  const fact = (k, v) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`;
  const facts = [
    fact("Age when tagged", esc(t.ageAtCertMin == null ? "–" : `${t.ageAtCertMin} min`)),
    fact("Liquidity", esc(usd(t.liq0))),
    fact("Market cap", esc(usd(t.mcap0))),
    fact("Price", esc(usd(t.price0))),
    fact("Pool", esc(p.dex ?? "–")),
    fact("LP locked or burned", esc(p.launchpad ? "Launchpad curve" : p.lockedPct == null && p.burnedPct == null ? "unknown" : pc((p.lockedPct ?? 0) + (p.burnedPct ?? 0)))),
    fact("CMC security level", esc(f.security?.level ?? "–")),
    fact("Top 10 holders", esc(pc(h.top10Pct))),
    fact("Largest wallet", esc(pc(h.topWalletPct))),
    fact("Launch bundlers", esc(pc(h.bundlerPct))),
    fact("Snipers", esc(pc(h.sniperPct))),
    fact("Same-funder group", esc(h.cluster ? `${h.cluster.wallets} wallets, ${pc(h.cluster.pct)}` : "none found")),
    fact("Traders, first hour", esc(a ? int(a.traders) : "–")),
    fact("Volume, first hour", esc(a ? usd(a.volumeUsd) : "–")),
  ].join("");
  const done = Object.fromEntries((t.checks ?? []).map((c) => [c.label, c]));
  const timeline = HORIZONS.map(([label, d]) => {
    const c = done[label];
    if (!c) return `<li><b>${label}</b>${t.certAt ? esc(t.certAt + d > Date.now() ? `Due ${inFuture(t.certAt + d)}` : "Due now") : "–"}</li>`;
    const move = t.price0 && c.price != null ? c.price / t.price0 - 1 : null;
    return `<li class="done"><b>${label}</b>${chip(c.status)}<div class="tabular" style="margin-top:8px">Price <span class="${move < 0 ? "down" : "up"}">${esc(pct(move))}</span><br>Liquidity ${esc(usd(c.liq))}</div>${c.receipt_id ? `<button class="rcpt" data-receipt="${esc(c.receipt_id)}" style="margin-top:8px">${esc(c.receipt_id)}</button>` : ""}</li>`;
  }).join("");
  const rc = (t.receipts ?? []).map((r) => `<button class="rcpt" data-receipt="${esc(r.id)}">${esc(r.id)}<span>${esc(r.endpoint.replace("/v1/dex/", ""))}${r.errorCode && r.errorCode !== "0" ? ` · error ${esc(r.errorCode)}` : ""}</span></button>`).join("");
  return `<div class="cert">
    <div class="side">${tag(t, { link: false, swing: true })}</div>
    <div>
      <section><h3>Why it got this tag</h3><ul class="reasons">${(t.reasons ?? []).map((r) => `<li><span class="k ${esc(r.kind)}">${esc(KIND[r.kind] ?? r.kind)}${r.points ? ` +${esc(r.points)}` : ""}</span><span>${esc(r.text)}<span class="f">${esc(r.field)}</span></span></li>`).join("")}</ul></section>
      <section><h3>What CoinMarketCap reported at the time</h3><dl class="facts">${facts}</dl></section>
      <section><h3>Follow-ups</h3><ol class="timeline">${timeline}</ol>${t.source === "check" ? '<p class="small muted" style="margin:12px 0 0">Tagged on request, so it is not graded on the public scoreboard.</p>' : ""}</section>
      <section><h3>Receipts</h3><p class="small muted">Every number above came from one of these CoinMarketCap responses. Open one to see the raw body.</p><div class="rcpts">${rc}</div>
        <p class="small muted" style="margin:14px 0 0">${esc(t.chain)} <code>${esc(t.address)}</code>${t.explorer ? ` · <a href="${esc(t.explorer)}" target="_blank" rel="noopener">View on explorer</a>` : ""}</p></section>
    </div></div>`;
}

// Click any [data-receipt] to see the raw CoinMarketCap response.
export function wireReceipts(root = document) {
  let dlg = document.querySelector("dialog.receipt");
  if (!dlg) {
    dlg = document.createElement("dialog");
    dlg.className = "drawer receipt";
    dlg.innerHTML = `<div class="drawer-head"><strong>Receipt</strong><button class="icon-btn" data-close>Close</button></div><div class="drawer-body"></div>`;
    document.body.append(dlg);
    dlg.addEventListener("click", (e) => { if (e.target === dlg || e.target.closest("[data-close]")) dlg.close(); });
  }
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-receipt]");
    if (!b) return;
    e.preventDefault();
    const body = dlg.querySelector(".drawer-body");
    body.innerHTML = `<div class="skeleton" style="height:300px"></div>`;
    dlg.showModal();
    try {
      const r = await api(`/api/receipt/${encodeURIComponent(b.dataset.receipt)}`);
      body.innerHTML = `<dl class="facts" style="margin-bottom:16px">
        <div><dt>Endpoint</dt><dd style="font-size:14px">${esc(r.method)} ${esc(r.endpoint)}</dd></div>
        <div><dt>HTTP / error_code</dt><dd>${esc(r.http)} / ${esc(r.error_code)}</dd></div>
        <div><dt>Credits</dt><dd>${esc(r.credits)}</dd></div>
        <div><dt>Fetched</dt><dd style="font-size:14px">${esc(new Date(r.at).toISOString().replace("T", " ").slice(0, 19))} UTC</dd></div></dl>
        <p class="small muted">Params: <code>${esc(JSON.stringify(r.params))}</code><br>Hash <code>${esc(r.id)}</code> is the first 12 characters of sha256 over the request and this body.</p>
        <pre class="json">${jsonHtml(r.body)}</pre>`;
    } catch (err) {
      body.innerHTML = `<div class="empty"><strong>Could not load this receipt.</strong> ${esc(err.message)}</div>`;
    }
  });
}
