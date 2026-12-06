import { api, esc, tag, chip, usd, pct, rate, int, ago, inFuture, WORD, OUTCOME, ARROW, MARK, certUrl, birthsChart, survivalChart, HORIZONS } from "./common.js";

document.querySelectorAll("[data-mark]").forEach((e) => (e.outerHTML = MARK));
document.querySelectorAll("[data-arrow]").forEach((e) => (e.innerHTML = ARROW));

const $ = (s) => document.querySelector(s);
const safe = (p) => p.catch(() => null);

const [feed, overview, cases, deaths, score, rcpts] = await Promise.all([
  safe(api("/api/feed?limit=80")),
  safe(api("/api/overview")),
  safe(api("/api/cases")),
  safe(api("/api/deaths?limit=20")),
  safe(api("/api/scoreboard")),
  safe(api("/api/receipts?limit=6")),
]);
const tokens = feed ?? [];
const latest = (v) => tokens.find((t) => t.verdict === v);

/* Live line in the hero pill */
if (overview) {
  const n = overview.births.reduce((s, b) => s + b.RED + b.AMBER + b.GREEN, 0);
  const screened = Object.values(overview.status.screened ?? {}).reduce((a, b) => a + b, 0);
  $("#live-line").textContent = overview.status.healthy
    ? `Live: ${int(n)} tokens tagged in the last 24 hours, ${int(screened)} launches screened`
    : `${int(n)} tokens tagged in the last 24 hours`;
}

/* Hero rack: the latest Amber, Red and Green, swinging in */
const rack = { left: latest("AMBER"), center: latest("RED") ?? tokens[0], right: latest("GREEN") };
for (const [slot, t] of Object.entries(rack)) {
  const el = $(`#rack .slot.${slot}`);
  if (!t) { el.innerHTML = ""; continue; }
  el.innerHTML = tag(t, { hung: true, swing: true });
  el.querySelector(".tag").style.animationDelay = { left: "0.15s", center: "0s", right: "0.3s" }[slot];
}

/* Event chips on the rails: real follow-ups and fresh tags */
const evs = [
  ...(deaths ?? []).map((d) => ({ t: d, html: `${chip(d.status, `${OUTCOME[d.status]} by ${d.foundAt}`)}<span class="what">tagged ${esc(WORD[d.verdict])}${d.priceMove != null ? `, ${esc(pct(d.priceMove))}` : ""}</span>` })),
  ...tokens.slice(0, 14).map((t) => ({ t, html: `${chip(t.verdict)}<span class="what">${esc(t.ageAtCertMin ?? "?")} min after launch</span>` })),
].slice(0, 12);
const spots = [[4, 10], [56, 0], [30, 44], [74, 38], [12, 76], [60, 80]];
const chipHtml = ({ t, html }, [x, y]) =>
  `<a class="ev" href="${certUrl(t)}" style="left:${x}%;top:${y}%">${t.logo ? `<img src="${esc(t.logo)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : '<span class="lg"></span>'}<span class="sym">${esc(t.symbol)}</span>${html}</a>`;
$("#events-top").innerHTML = evs.slice(0, 6).map((e, i) => chipHtml(e, spots[i])).join("");
$("#events-bottom").innerHTML = evs.slice(6, 12).map((e, i) => chipHtml(e, spots[(i + 3) % 6])).join("");

/* Feature previews, from real tokens */
const withCluster = tokens.find((t) => t.verdict === "RED" && t.reasons.some((r) => r.id === "cluster")) ?? latest("RED") ?? tokens[0];
if (withCluster) {
  const d = await safe(api(`/api/token/${withCluster.chain}/${withCluster.address}`));
  const h = d?.facts?.holders;
  if (h) {
    const row = (label, v, hot) => `<div class="hrow${hot ? " hot" : ""}"><div>${esc(label)}<div class="bar"><i style="width:${Math.min(100, v ?? 0)}%"></i></div></div><span class="v">${v == null ? "–" : `${v.toFixed(1)}%`}</span></div>`;
    $("#preview-holders").innerHTML = `<div class="fh"><span>${esc(d.symbol)} holders</span><span class="faint">${esc(d.ageAtCertMin)} min after launch</span></div>
      ${row(h.cluster ? `${h.cluster.wallets} wallets, one funder` : "Largest same-funder group", h.cluster?.pct ?? 0, (h.cluster?.pct ?? 0) >= 8)}
      ${row("Largest single wallet", h.topWalletPct, h.topWalletPct >= 20)}
      ${row("Top 10 wallets", h.top10Pct, h.top10Pct >= 30)}
      ${row("Launch bundlers", h.bundlerPct, h.bundlerPct >= 15)}
      ${row("Snipers", h.sniperPct, h.sniperPct >= 10)}
      <div class="small faint" style="padding:10px 4px 0">Pool and contract accounts removed. From <code>holders/list</code>.</div>`;
  }
}
const tagged = latest("RED") ?? tokens[0];
$("#preview-tag").innerHTML = tagged ? tag(latest("AMBER") ?? tagged, { light: true }) : "";

const sb = score;
const firstWithData = sb?.horizons.find((h) => h.graded > 0);
if (sb) {
  const rows = ["RED", "AMBER", "GREEN"].map((v) => `<tr><td>${chip(v)}</td><td class="num">${int(sb.births[v] ?? 0)}</td>${["1h", "24h"].map((l) => { const h = sb.horizons.find((x) => x.label === l); const r = h?.byVerdict[v]; return `<td class="num">${r?.n ? rate(r.deathRate) : '<span class="faint">waiting</span>'}</td>`; }).join("")}</tr>`).join("");
  $("#preview-score").innerHTML = `<div class="fh"><span>Scoreboard</span><span class="faint">${int(sb.total)} tagged</span></div><table class="sc-table"><thead><tr><th>Tag</th><th>Tagged</th><th>Dead at 1h</th><th>Dead at 24h</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/* Case files: real outcomes, misses included. Before any follow-up lands, show the open cases honestly. */
const caseCard = (c, kind, quote) => `<a class="case ${esc(c.verdict)}" href="${certUrl(c)}" style="text-decoration:none">
  <div class="case-tag">${tag(c, { mini: true, link: false })}</div>
  <div><span class="kind">${esc(kind)}</span><p class="q">${quote}</p></div><div class="case-spacer"></div>
  <div class="by"><span><strong>${esc(c.symbol)}</strong> <span class="faint">${esc(c.name)}</span></span><span class="faint">Open the certificate</span></div></a>`;
const reasonOf = (c) => esc(c.topReason ?? c.reasons?.find((r) => r.kind !== "info" && r.kind !== "ok")?.text ?? c.reasons?.[0]?.text ?? "No warning signs found");
const decided = [
  ...(cases?.redRight ?? []).slice(0, 2).map((c) => caseCard(c, "Tagged Red, and it died", `“${reasonOf(c)}.” Tagged ${c.ageAtCertMin} min after launch. Found ${OUTCOME[c.status].toLowerCase()} at the ${esc(c.foundAt)} check${c.priceMove != null ? `, price ${esc(pct(c.priceMove))}` : ""}.`)),
  ...(cases?.greenRight ?? []).slice(0, 1).map((c) => caseCard(c, "Tagged Green, and it lived", `Nothing alarming in the holders or the contract. Still alive at the ${esc(c.foundAt)} check${c.priceMove != null ? `, price ${esc(pct(c.priceMove))}` : ""}.`)),
  ...(cases?.greenMissed ?? []).map((c) => caseCard(c, "A miss: tagged Green, but it died", `We saw nothing wrong. It was ${OUTCOME[c.status].toLowerCase()} by the ${esc(c.foundAt)} check${c.priceMove != null ? `, price ${esc(pct(c.priceMove))}` : ""}. It counts against us on the scoreboard.`)),
  ...(cases?.redMissed ?? []).map((c) => caseCard(c, "A miss: tagged Red, but it lived", `“${reasonOf(c)}.” Still alive at the ${esc(c.foundAt)} check. It counts against us on the scoreboard.`)),
];
if (decided.length) $("#case-row").innerHTML = decided.join("");
else {
  const open = [latest("RED"), latest("GREEN"), latest("AMBER")].filter(Boolean);
  $("#case-row").innerHTML = open.map((c) => {
    const due = HORIZONS.map(([, d]) => c.certAt + d).find((x) => x > Date.now());
    return caseCard(c, `Open case: tagged ${WORD[c.verdict]}`, `“${reasonOf(c)}.” Tagged ${c.ageAtCertMin} min after launch. The first verdict on this call lands ${esc(due ? inFuture(due) : "soon")}.`);
  }).join("") || `<div class="empty"><strong>No tags yet.</strong> The collector writes the first ones within minutes of starting.</div>`;
}

/* Dashboard window: the real registry */
$("#win-count").textContent = tokens.length ? `${int(sb?.total ?? tokens.length)} tags` : "";
$("#win-table").innerHTML = `<thead><tr><th>Token</th><th>Tag</th><th>Age</th><th>Liquidity</th><th>Top reason</th><th>Outcome</th></tr></thead><tbody>${tokens.slice(0, 10).map((t) => `<tr><td>${t.logo ? `<img src="${esc(t.logo)}" alt="" referrerpolicy="no-referrer" onerror="this.style.visibility='hidden'">` : ""}${esc(t.symbol)}</td><td>${chip(t.verdict)}</td><td class="num">${esc(t.ageAtCertMin)} min</td><td class="num">${esc(usd(t.liq0))}</td><td>${esc((t.reasons.find((r) => r.kind !== "info") ?? t.reasons[0])?.text ?? "").slice(0, 48)}</td><td>${t.latest ? chip(t.latest.status) : chip("PENDING", "Pending")}</td></tr>`).join("")}</tbody>`;

/* Receipts card */
$("#rlist").innerHTML = (rcpts ?? []).slice(0, 4).map((r) => `<div><code>${esc(r.endpoint.replace("/v1/dex/", ""))}</code><span class="faint">${esc(r.id)}</span></div>`).join("");

/* Scoreboard section */
if (sb) {
  const h = firstWithData ?? sb.horizons[0];
  const colors = { RED: "var(--red)", AMBER: "var(--amber)", GREEN: "var(--green)" };
  const lift = h.lift;
  const P = h.policy;
  const bar = (label, r, cls, note) => `<div class="pbar"><div class="pbar-l"><span>${label}</span><strong>${r == null ? "–" : `${rate(r)} died`}</strong></div><div class="pbar-t"><i class="${cls}" style="width:${r == null ? 0 : r * 100}%"></i></div><div class="faint small">${note}</div></div>`;
  $("#score-body").innerHTML = `<div class="score-panel"><h3>Still alive at each follow-up, by tag</h3>${survivalChart(sb.horizons, { height: 300 })}
      <p class="small faint" style="margin:6px 0 0">Bands are 95% ranges. Each point counts only tokens old enough to reach it, so later points fill in over the coming days.</p></div>
    <div class="score-panel"><h3>${P ? `If you had followed the tags, at ${esc(h.label)}` : "Tagged so far"}</h3>
      ${P ? `<div class="pbars">${bar("Bought everything", h.all.deathRate, "all", `${int(h.all.n)} tokens graded`)}${bar("Skipped every Red", P.skipRed.deathRate, "amber", `${rate(P.skipRed.deathsAvoided)} of the deaths avoided`)}${bar("Bought only Greens", P.onlyGreen.deathRate, "green", `${rate(P.onlyGreen.deathsAvoided)} of the deaths avoided, ${rate(P.onlyGreen.survivorsKept)} of survivors kept`)}</div>
        <p class="small muted" style="margin:18px 0 0">Red died ${lift != null ? `${lift.toFixed(1)}×` : "–"} as often as Green. Most new tokens die whatever their tag; the tag cuts how often you hold one.</p>`
      : `<div class="big-stat">${int(sb.total)}</div><p class="small muted" style="margin:10px 0 14px">Red ${int(sb.births.RED ?? 0)}, Amber ${int(sb.births.AMBER ?? 0)}, Green ${int(sb.births.GREEN ?? 0)}. The first outcomes arrive at the 1-hour follow-up.</p>${overview ? `<div class="births-mini">${birthsChart(overview.births.slice(-12), { height: 120 })}</div>` : ""}`}
      <a class="btn" href="/app/scoreboard" style="margin-top:20px">Open the full scoreboard <span class="arr" data-arrow></span></a></div>`;
  document.querySelectorAll("#score-body [data-arrow]").forEach((e) => (e.innerHTML = ARROW));
}

/* Honesty: a real receipt */
const r0 = (rcpts ?? []).find((r) => r.endpoint.includes("holders")) ?? (rcpts ?? [])[0];
if (r0) {
  $("#receipt-vis").innerHTML = `<div class="paper"><div class="t">Receipt</div>
    <div class="r"><span>endpoint</span><span>${esc(r0.method)} ${esc(r0.endpoint.replace("/v1/dex/", "dex/"))}</span></div>
    <div class="r"><span>http</span><span>${esc(r0.http)}</span></div>
    <div class="r"><span>error_code</span><span>${esc(r0.error_code)}</span></div>
    <div class="r"><span>credits</span><span>${esc(r0.credits)}</span></div>
    <div class="r"><span>bytes</span><span>${int(r0.bytes)}</span></div>
    <div class="r"><span>fetched</span><span>${esc(ago(r0.at))}</span></div>
    <div class="hash">sha256 ${esc(r0.id)}…</div></div>`;
} else $("#receipt-vis").innerHTML = "";

/* Final CTA: real tags floating around */
const pos = [[4, 8, -10], [82, 6, 9], [0, 58, 7], [86, 54, -8], [16, 30, 4], [72, 30, -5]];
$("#floaters").innerHTML = tokens.slice(0, 6).map((t, i) => `<div class="fl" style="left:${pos[i][0]}%;top:${pos[i][1]}%;transform:rotate(${pos[i][2]}deg)">${tag(t, { mini: true, link: false, reasons: [] })}</div>`).join("");
