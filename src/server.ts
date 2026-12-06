// HTTP API + static site. Zero dependencies.
//
//   GET  /api/feed                     latest birth certificates
//   GET  /api/token/:chain/:address    one certificate with its checks and receipts
//   GET  /api/receipt/:id              the raw CMC response behind a number
//   GET  /api/scoreboard               how the calls turned out
//   POST /api/check {chain, address}   certify any token now (4 credits)

import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { openDb, saveReceipt, creditsSince } from "./db.ts";
import { Cmc } from "./cmc.ts";
import { CHAINS, chainOf } from "./chains.ts";
import { certify } from "./pipeline.ts";
import { scoreboard } from "./scoreboard.ts";
import { births, cases, deaths, receipts, status } from "./insights.ts";
import { keyInfo, allowanceSoFar, type KeyInfo } from "./budget.ts";

const db = openDb();
const cmc = process.env.CMC_API_KEY ? new Cmc({ onReceipt: (r) => saveReceipt(db, r) }) : null;
const PORT = Number(process.env.PORT ?? 8787);
const WEB = new URL("../web/", import.meta.url).pathname;
const DAILY = Number(process.env.DAILY_CREDITS ?? 2500);
const CHECK_DAILY = Number(process.env.CHECK_DAILY_CREDITS ?? 400);
const perIp = new Map<string, number[]>();
let checkDay = 0;
let checkSpent = 0; // credits spent by on-demand checks today

// The key's plan and usage (/v1/key/info costs 0 credits), cached for 10 minutes.
let plan: KeyInfo | null = null;
async function planInfo() {
  if (cmc && (!plan || Date.now() - plan.fetchedAt > 10 * 60_000)) {
    try {
      plan = await keyInfo(cmc);
    } catch {}
  }
  if (!plan) return null;
  const pace = allowanceSoFar(plan, { reserve: Number(process.env.RESERVE_CREDITS ?? 6000), reserveAfter: Date.parse(process.env.RESERVE_AFTER ?? "2026-12-10T00:00:00Z"), maxDaily: DAILY }, Date.now());
  // The cached usage is up to 10 minutes old; add what was spent since, from our own receipts.
  const since = plan.fetchedAt >= new Date().setUTCHours(0, 0, 0, 0) ? creditsSince(db, plan.fetchedAt) : 0;
  return { limitMonthly: plan.limitMonthly, usedMonth: plan.usedMonth + since, leftMonth: plan.leftMonth - since, usedToday: plan.usedToday + since, resetAt: plan.resetAt, ratePerMinute: plan.ratePerMinute, fetchedAt: plan.fetchedAt, dailyAllowance: pace.daily, allowedSoFar: pace.soFar };
}
const fullStatus = async () => ({ ...status(db, DAILY), plan: await planInfo() });

const json = (res: ServerResponse, code: number, body: unknown) => {
  res.writeHead(code, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
};

const row2token = (t: any) => {
  const facts = JSON.parse(t.facts ?? "{}");
  const last = db.prepare(`SELECT label, status, price, liq, at FROM checks WHERE chain=? AND address=? ORDER BY at DESC LIMIT 1`).get(t.chain, t.address) as any;
  return {
    chain: t.chain,
    address: t.address,
    symbol: t.symbol,
    name: t.name,
    logo: t.logo,
    bornAt: t.born_at,
    certAt: t.cert_at,
    ageAtCertMin: t.born_at ? Math.round((t.cert_at - t.born_at) / 60000) : null,
    source: t.source,
    verdict: t.verdict,
    risk: t.risk,
    reasons: JSON.parse(t.reasons ?? "[]"),
    price0: t.price0,
    liq0: t.liq0,
    mcap0: t.mcap0,
    venue: facts.pool?.dex ?? null,
    outcome: t.outcome,
    latest: last ?? null,
  };
};

async function body(req: IncomingMessage) {
  let s = "";
  for await (const c of req) s += c;
  return s ? JSON.parse(s) : {};
}

function limited(ip: string) {
  const now = Date.now();
  const hits = (perIp.get(ip) ?? []).filter((t) => now - t < 10 * 60_000);
  hits.push(now);
  perIp.set(ip, hits);
  return hits.length > 6;
}

async function api(req: IncomingMessage, res: ServerResponse, url: URL) {
  const p = url.pathname.split("/").filter(Boolean); // ["api", ...]
  if (req.method === "GET" && p[1] === "feed") {
    const verdict = url.searchParams.get("verdict");
    const q = (url.searchParams.get("q") ?? "").trim();
    const limit = Math.min(200, Number(url.searchParams.get("limit") ?? 60));
    const offset = Math.max(0, Number(url.searchParams.get("offset") ?? 0));
    const where = ["source='live'", "COALESCE(liq0,0) >= 1000"];
    const args: (string | number)[] = [];
    if (verdict) where.push("verdict=?"), args.push(verdict);
    if (q) where.push("(symbol LIKE ? OR name LIKE ? OR address = ?)"), args.push(`%${q}%`, `%${q}%`, q);
    const rows = db.prepare(`SELECT * FROM tokens WHERE ${where.join(" AND ")} ORDER BY cert_at DESC LIMIT ? OFFSET ?`).all(...args, limit, offset);
    return json(res, 200, rows.map(row2token));
  }
  if (req.method === "GET" && p[1] === "overview") {
    return json(res, 200, { births: births(db, Number(url.searchParams.get("hours") ?? 24)), status: await fullStatus() });
  }
  if (req.method === "GET" && p[1] === "status") return json(res, 200, await fullStatus());
  if (req.method === "GET" && p[1] === "cases") return json(res, 200, cases(db));
  if (req.method === "GET" && p[1] === "deaths") return json(res, 200, deaths(db, Math.min(200, Number(url.searchParams.get("limit") ?? 50))));
  if (req.method === "GET" && p[1] === "receipts") return json(res, 200, receipts(db, Math.min(300, Number(url.searchParams.get("limit") ?? 100)), url.searchParams.get("endpoint") ?? undefined));
  if (req.method === "GET" && p[1] === "token" && p[2] && p[3]) {
    const t = db.prepare(`SELECT * FROM tokens WHERE chain=? AND address=?`).get(p[2], p[3]) as any;
    if (!t) return json(res, 404, { error: "not certified yet" });
    const checks = db.prepare(`SELECT label, at, price, liq, mcap, status, receipt_id FROM checks WHERE chain=? AND address=? ORDER BY at`).all(p[2], p[3]);
    return json(res, 200, { ...row2token(t), facts: JSON.parse(t.facts), receipts: JSON.parse(t.receipt_ids ?? "[]"), checks, explorer: CHAINS[t.chain as keyof typeof CHAINS]?.explorer.replace("%s", t.address) });
  }
  if (req.method === "GET" && p[1] === "receipt" && p[2]) {
    const r = db.prepare(`SELECT id, method, endpoint, params, http, error_code, error_message, credits, at, body FROM receipts WHERE id=?`).get(p[2]) as any;
    if (!r) return json(res, 404, { error: "no such receipt" });
    let parsed: unknown = r.body;
    try {
      parsed = JSON.parse(r.body);
    } catch {}
    return json(res, 200, { ...r, params: JSON.parse(r.params), body: parsed });
  }
  if (req.method === "GET" && p[1] === "scoreboard") {
    const dayStart = new Date().setUTCHours(0, 0, 0, 0);
    return json(res, 200, { ...scoreboard(db), creditsToday: creditsSince(db, dayStart) });
  }
  if (req.method === "POST" && p[1] === "check") {
    if (!cmc) return json(res, 503, { error: "this server has no CMC key configured" });
    const { chain, address } = await body(req);
    const ip = String(req.headers["x-forwarded-for"] ?? req.socket.remoteAddress ?? "?").split(",")[0];
    if (limited(ip)) return json(res, 429, { error: "slow down: 6 checks per 10 minutes" });
    const today = new Date().setUTCHours(0, 0, 0, 0);
    if (checkDay !== today) (checkDay = today), (checkSpent = 0);
    if (checkSpent + 4 > CHECK_DAILY) return json(res, 429, { error: "today's credit budget for checks is spent; try tomorrow" });
    let c;
    try {
      c = chainOf(String(chain));
    } catch (e) {
      return json(res, 400, { error: (e as Error).message });
    }
    const addr = String(address ?? "").trim();
    if (!/^[A-Za-z0-9]{32,48}$/.test(addr) && !/^0x[0-9a-fA-F]{40}$/.test(addr)) return json(res, 400, { error: "that does not look like a token address" });
    try {
      const before = cmc.creditsSpent;
      try {
        await certify(cmc, db, c, addr, "check");
      } finally {
        checkSpent += cmc.creditsSpent - before;
      }
      const t = db.prepare(`SELECT * FROM tokens WHERE chain=? AND address=?`).get(c.key, addr) as any;
      return json(res, 200, row2token(t));
    } catch (e) {
      return json(res, 502, { error: (e as Error).message });
    }
  }
  json(res, 404, { error: "unknown route" });
}

const TYPES: Record<string, string> = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon" };

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  try {
    if (url.pathname.startsWith("/api/")) return await api(req, res, url);
    let path = normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, "");
    // Pages: landing at /, dashboard under /app, shareable certificates under /t/
    if (path === "/" || path === "/index.html") path = "/index.html";
    else if (path === "/app" || path.startsWith("/app/")) path = extname(path) ? path : "/app.html";
    else if (path.startsWith("/t/")) path = "/cert.html";
    else if (!extname(path)) path = "/404.html";
    const file = await readFile(join(WEB, path));
    res.writeHead(path === "/404.html" ? 404 : 200, { "Content-Type": TYPES[extname(path)] ?? "application/octet-stream", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "no-referrer", "Cache-Control": "no-cache" });
    res.end(file);
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return json(res, 404, { error: "not found" });
    json(res, 500, { error: (e as Error).message });
  }
}).listen(PORT, () => console.log(`Day Zero on http://localhost:${PORT}`));
