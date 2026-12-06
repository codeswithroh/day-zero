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
  }
  // A modal dialog sits in the top layer; a toast outside it would be hidden behind.
  const host = document.querySelector("dialog[open]") ?? document.body;
  if (el.parentNode !== host) host.append(el);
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
      <section><h3>What happened next</h3>${lifeChart(t)}<ol class="timeline">${timeline}</ol>${t.source === "check" ? '<p class="small muted" style="margin:12px 0 0">Tagged on request, so it is not graded on the public scoreboard.</p>' : ""}</section>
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

/* ---------- Charts ---------- */

const STEPS = [["Tag", 0], ...HORIZONS];
const ratioLabel = (r) => {
  if (r === 1) return "0%";
  if (r > 1) return `+${Math.round((r - 1) * 100).toLocaleString("en-US")}%`;
  const d = (1 - r) * 100;
  return `−${d >= 99 && d < 100 ? d.toFixed(1).replace(/\.0$/, "") : Math.round(d)}%`;
};

// Price and liquidity from the tag through each follow-up, as a share of the
// value at tag time, on a log scale. The shaded floor is where "died" starts.
export function lifeChart(t) {
  const W = 640, H = 230, pad = { l: 58, r: 46, t: 14, b: 40 };
  const done = Object.fromEntries((t.checks ?? []).map((c) => [c.label, c]));
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (STEPS.length - 1);
  const ratio = (v, v0) => (v0 && v != null ? Math.max(0.001, v / v0) : null);
  const series = (key, v0) => STEPS.map(([label], i) => ({ i, label, r: i === 0 ? (v0 ? 1 : null) : ratio(done[label]?.[key], v0), c: done[label] }));
  const price = series("price", t.price0);
  const liq = series("liq", t.liq0);
  const rs = [...price, ...liq].map((p) => p.r).filter((r) => r != null);
  const lo = Math.min(0.05, ...rs) * 0.8, hi = Math.max(2, ...rs) * 1.25;
  const y = (r) => pad.t + ((Math.log10(hi) - Math.log10(r)) / (Math.log10(hi) - Math.log10(lo))) * (H - pad.t - pad.b);
  // 0% and the death line first; others only where they will not collide.
  const ticks = [];
  for (const v of [1, 0.2, 0.01, 10, 0.001, 0.1, 2, 100, 0.5, 5, 1000]) if (v >= lo && v <= hi && ticks.every((u) => Math.abs(y(u) - y(v)) >= 17)) ticks.push(v);
  const grid = ticks.map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}" class="${v === 1 ? "base" : ""}"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end">${ratioLabel(v)}</text>`).join("");
  const zone = `<rect x="${pad.l}" y="${y(0.2)}" width="${W - pad.l - pad.r}" height="${H - pad.b - y(0.2)}" class="zone"/><text x="${W - pad.r - 8}" y="${H - pad.b - 8}" text-anchor="end" class="zone-l">Price down 80%: counted as died</text>`;
  const path = (pts) => pts.filter((p) => p.r != null).map((p, k) => `${k ? "L" : "M"}${x(p.i).toFixed(1)},${y(p.r).toFixed(1)}`).join("");
  const now = Date.now();
  const xl = STEPS.map(([label, d], i) => {
    const c = done[label];
    const sub = i === 0 ? (t.certAt ? clock(t.certAt) : "") : c ? OUTCOME[c.status] : t.certAt ? (t.certAt + d > now ? inFuture(t.certAt + d, now) : "due now") : "";
    return `<text x="${x(i)}" y="${H - 22}" text-anchor="middle" class="xl">${label === "Tag" ? "At tag" : label}</text><text x="${x(i)}" y="${H - 7}" text-anchor="middle" class="xs ${c ? c.status : ""}">${esc(sub)}</text>`;
  }).join("");
  const dots = (pts, cls) => pts.filter((p) => p.r != null).map((p) => `<circle cx="${x(p.i)}" cy="${y(p.r)}" r="${p.i ? 4.5 : 3.5}" class="${cls} ${p.c?.status ?? ""}"><title>${p.label === "Tag" ? "At tag" : p.label}: ${cls === "p" ? "price" : "liquidity"} ${ratioLabel(p.r)}</title></circle>`).join("");
  const graded = (t.checks ?? []).length;
  const note = graded ? "" : `<text x="${(pad.l + W - pad.r) / 2}" y="${y(1) - 14}" text-anchor="middle" class="note">${t.source === "check" ? "Tagged on request: not followed up" : "The first follow-up is an hour after tagging"}</text>`;
  return `<figure class="life"><figcaption><span class="lk p">Price</span><span class="lk l">Liquidity</span><span class="faint">change since the tag, log scale</span></figcaption>
  <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Price and liquidity after the tag: ${esc((t.checks ?? []).map((c) => `${c.label} ${OUTCOME[c.status]}`).join(", ") || "no follow-ups yet")}">
  ${zone}${grid}<path d="${path(liq)}" class="ln l"/><path d="${path(price)}" class="ln p"/>${dots(liq, "l")}${dots(price, "p")}${xl}${note}</svg></figure>`;
}

// Share of tokens still alive at each follow-up, one line per tag, with the 95% interval as a band.
export function survivalChart(horizons, { height = 280 } = {}) {
  const W = 720, H = height, pad = { l: 44, r: 92, t: 16, b: 44 };
  const x = (i) => pad.l + (i * (W - pad.l - pad.r)) / (STEPS.length - 1);
  const y = (v) => pad.t + (1 - v) * (H - pad.t - pad.b);
  const col = { RED: "var(--red)", AMBER: "var(--amber)", GREEN: "var(--green)" };
  const grid = [0, 0.25, 0.5, 0.75, 1].map((v) => `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${pad.l - 8}" y="${y(v) + 4}" text-anchor="end">${v * 100}%</text>`).join("");
  const byLabel = Object.fromEntries(horizons.map((h) => [h.label, h]));
  const ends = [];
  const lines = ["GREEN", "AMBER", "RED"].map((v) => {
    const pts = [{ i: 0, a: 1, lo: 1, hi: 1 }];
    HORIZONS.forEach(([label], k) => {
      const b = byLabel[label]?.byVerdict?.[v];
      if (b?.n) pts.push({ i: k + 1, a: b.alive / b.n, lo: 1 - b.ci[1], hi: 1 - b.ci[0], n: b.n });
    });
    if (pts.length < 2) return "";
    const band = `${pts.map((p) => `${x(p.i)},${y(p.hi)}`).join(" ")} ${pts.slice().reverse().map((p) => `${x(p.i)},${y(p.lo)}`).join(" ")}`;
    const last = pts[pts.length - 1];
    ends.push({ v, y: y(last.a), x: x(last.i), a: last.a });
    return `<polygon points="${band}" fill="${col[v]}" opacity="0.13"/><path d="${pts.map((p, k) => `${k ? "L" : "M"}${x(p.i)},${y(p.a)}`).join("")}" fill="none" stroke="${col[v]}" stroke-width="2.5" stroke-linejoin="round"/>${pts.slice(1).map((p) => `<circle cx="${x(p.i)}" cy="${y(p.a)}" r="4" fill="${col[v]}"><title>${WORD[v]} at ${STEPS[p.i][0]}: ${rate(p.a)} alive of ${p.n} (95% range ${rate(p.lo)} to ${rate(p.hi)})</title></circle>`).join("")}`;
  }).join("");
  // keep end labels from colliding
  ends.sort((a, b) => a.y - b.y).forEach((e, k, arr) => { if (k && e.y - arr[k - 1].y < 16) e.y = arr[k - 1].y + 16; });
  const labels = ends.map((e) => `<text x="${e.x + 10}" y="${e.y + 4}" class="end" fill="${col[e.v]}">${WORD[e.v]} ${rate(e.a)}</text>`).join("");
  const xl = STEPS.map(([label], i) => {
    const h = byLabel[label];
    return `<text x="${x(i)}" y="${H - 24}" text-anchor="middle" class="xl">${i ? label : "At tag"}</text><text x="${x(i)}" y="${H - 8}" text-anchor="middle" class="xs">${i ? (h?.graded ? `${int(h.graded)} graded` : "not yet") : ""}</text>`;
  }).join("");
  return `<svg class="chart survival" viewBox="0 0 ${W} ${H}" role="img" aria-label="Share of tokens still alive at each follow-up, by tag">${grid}${lines}${labels}${xl}</svg>`;
}

// "92%" with its 95% interval underneath when the sample is small enough for it to matter.
export const rateCi = (b) => (b?.n ? `${rate(b.deathRate)}<small class="ci">${rate(b.ci[0])}–${rate(b.ci[1])}</small>` : "–");

/* ---------- Watchlist (this browser only) ---------- */
const WKEY = "dz.watch";
export const watch = {
  list: () => { try { return JSON.parse(localStorage.getItem(WKEY) ?? "[]"); } catch { return []; } },
  has: (id) => watch.list().includes(id),
  toggle(id) {
    const l = watch.list();
    const on = !l.includes(id);
    localStorage.setItem(WKEY, JSON.stringify(on ? [id, ...l].slice(0, 50) : l.filter((x) => x !== id)));
    dispatchEvent(new CustomEvent("watch-change", { detail: { id, on } }));
    return on;
  },
};
const STAR = `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M10 2.5l2.3 4.8 5.2.7-3.8 3.6.9 5.2L10 14.3l-4.6 2.5.9-5.2L2.5 8l5.2-.7z"/></svg>`;
export const starBtn = (t) => {
  const id = `${t.chain}:${t.address}`;
  const on = watch.has(id);
  return `<button type="button" class="star${on ? " on" : ""}" data-watch="${esc(id)}" aria-pressed="${on}">${STAR}<span>${on ? "Watching" : "Watch"}</span></button>`;
};
export function wireStars(root = document) {
  root.addEventListener("click", (e) => {
    const b = e.target.closest("[data-watch]");
    if (!b) return;
    e.preventDefault();
    e.stopPropagation();
    const on = watch.toggle(b.dataset.watch);
    document.querySelectorAll(`[data-watch="${CSS.escape(b.dataset.watch)}"]`).forEach((x) => {
      x.classList.toggle("on", on);
      x.setAttribute("aria-pressed", on);
      x.querySelector("span").textContent = on ? "Watching" : "Watch";
    });
    toast(on ? "Added to your watchlist. You will see each follow-up as it lands." : "Removed from your watchlist");
  });
}

/* ---------- Embeds ---------- */
export function embedBlock(t) {
  const site = location.origin;
  const page = `${site}${certUrl(t)}`;
  const badge = `${site}/api/badge/${encodeURIComponent(t.chain)}/${encodeURIComponent(t.address)}.svg`;
  const snippets = [
    ["Markdown", `[![Day Zero tag for ${t.symbol}](${badge})](${page})`],
    ["HTML", `<a href="${page}"><img src="${badge}" alt="Day Zero tag for ${t.symbol}" width="320" height="56"></a>`],
    ["JSON", `${site}/api/lookup/${encodeURIComponent(t.chain)}/${encodeURIComponent(t.address)}`],
  ];
  return `<section class="embed"><h3>Share or embed</h3><p class="small muted">The badge updates itself as follow-ups land. Paste it into a README, a Notion page or a community post.</p>
    <a href="${esc(page)}" class="badge-prev"><img src="${esc(badge)}" alt="Day Zero badge for ${esc(t.symbol)}" width="320" height="56"></a>
    <div class="snips">${snippets.map(([k, v]) => `<div class="snip"><span class="faint small">${k}</span><code>${esc(v)}</code><button type="button" class="icon-btn" data-copy="${esc(v)}">Copy</button></div>`).join("")}</div></section>`;
}
export function wireCopy(root = document) {
  root.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy]");
    if (!b) return;
    try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; setTimeout(() => (b.textContent = "Copy"), 1600); } catch { toast("Select the text to copy it"); }
  });
}

/* ---------- Theme ---------- */
export const theme = {
  get: () => document.documentElement.dataset.theme ?? "light",
  set(v) { document.documentElement.dataset.theme = v; localStorage.setItem("dz.theme", v); dispatchEvent(new CustomEvent("theme-change")); },
  toggle() { theme.set(theme.get() === "dark" ? "light" : "dark"); },
};
