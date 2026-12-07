<div align="center">

<img src="web/assets/favicon.svg" width="72" alt="Day Zero logo" />

# Day Zero

**A birth certificate for every new token, and a public record of whether it was right.**

Day Zero tags new Solana tokens Red, Amber or Green in their first minutes, using CoinMarketCap's DEX data.<br>
It checks back at 1, 6, 24 and 72 hours, autopsies the ones that die, and publishes every hit and every miss.

[![Live](https://img.shields.io/badge/live-day--zero--teal.vercel.app-3861fb?style=flat-square)](https://day-zero-teal.vercel.app)
[![Demo video](https://img.shields.io/badge/demo-watch%20on%20YouTube-ff0000?style=flat-square&logo=youtube&logoColor=white)](https://www.youtube.com/watch?v=9JALAKGUeL8)
[![Built on CoinMarketCap](https://img.shields.io/badge/built%20on-CoinMarketCap%20API-17181b?style=flat-square)](https://coinmarketcap.com/api/)
[![Node 24](https://img.shields.io/badge/node-24%2B-3c873a?style=flat-square&logo=node.js&logoColor=white)](#run-it-locally)
[![Zero dependencies](https://img.shields.io/badge/runtime%20deps-0-brightgreen?style=flat-square)](package.json)
[![License: MIT](https://img.shields.io/badge/license-MIT-lightgrey?style=flat-square)](LICENSE)

[**Live site**](https://day-zero-teal.vercel.app) ·
[**Dashboard**](https://day-zero-teal.vercel.app/app) ·
[**Docs and API**](https://day-zero-teal.vercel.app/docs) ·
[**Demo video**](https://www.youtube.com/watch?v=9JALAKGUeL8)

<sub>Built for <b>Build with CMC: API Hackathon, Round 2</b> · Track: <b>Markets and Trading Tools</b></sub>

<br>

<img src="docs/images/landing.png" alt="Day Zero landing page: three hanging tags, Amber, Red and Green, for tokens tagged minutes ago" width="100%" />

</div>

---

## Contents

- [Why this exists](#why-this-exists)
- [How it works](#how-it-works)
- [What you get](#what-you-get)
- [Does the tag work?](#does-the-tag-work)
- [Built on CoinMarketCap](#built-on-coinmarketcap)
- [Run it locally](#run-it-locally)
- [API](#api)
- [Architecture](#architecture)
- [Honest limits](#honest-limits)
- [API feedback](#api-feedback)
- [License](#license)

## Why this exists

A friend lost $500, the last of his savings, on a meme coin. He said that if a site had shown which coin was about to get rugged, he would never have bought it.

Hundreds of tokens launch every hour, and most are dead by the next day. A buyer gets minutes to decide, and the warnings they get either fire on everything or on nothing. Day Zero makes a call in those first minutes, explains every reason with the API field it came from, and then proves, in public, how often that call was right.

## How it works

```mermaid
flowchart LR
    A["Spot<br/><code>dex/tokens/transactions</code><br/>swap tape, every minute"] --> B["Age check<br/><code>dex/token</code><br/>under 6 h, $1k+ liquidity"]
    B --> C["Examine<br/><code>security/detail</code><br/><code>token/pools</code><br/><code>holders/list</code>"]
    C --> D{"Tag<br/>Red · Amber · Green"}
    D --> E["Follow up<br/>1h · 6h · 24h · 72h<br/>scoreboard"]
    E --> F["Autopsy<br/><code>liquidity-change/list</code><br/>creator swaps · holders"]
    M["Market weather<br/>Fear and Greed · altcoin season<br/>global metrics · SOL"] -.stamps.-> D
```

1. **Spot.** Every minute the collector reads Solana's live swap tape and keeps tokens trading on launchpads (pump.fun, PumpSwap, Meteora, LaunchLab and others).
2. **Age check.** One credit on `dex/token`. Only tokens under 6 hours old with at least $1k of liquidity go on.
3. **Examine.** The security scan, the pools, and the top 100 holders with CoinMarketCap's tags and each wallet's **funding source**.
4. **Tag.** Plain rules, no model. Each reason names the CMC field behind it:
   - one wallet, or one *funder* behind many wallets, holding a large share (`holders/list` `fundingSource`)
   - launch bundlers and snipers still holding (`tag_initial_bundler`, `tag_sniper`)
   - a live mint or freeze authority, a honeypot, a trade tax (`security/detail`)
   - a pool the creator can pull versus a launchpad curve nobody can (`token/pools` `lr`/`br`)
   - thin liquidity, and a first hour with almost no real traders (`token` `sts`)
5. **Follow up.** At 1h, 6h, 24h and 72h the token is read again and labelled **Alive**, **Died** (price down 80%+ or under $1k liquidity), **Rugged** (a creator-controlled pool lost 90% of its liquidity) or **Vanished**.
6. **Autopsy.** After the 1-hour check, four more endpoints say who pulled the pool, what the creator sold, what they still hold, and how many holders the token reached.

## What you get

<table>
  <tr>
    <td width="50%"><img src="docs/images/certificate.png" alt="A Red certificate with every reason and its CMC field" /></td>
    <td width="50%"><img src="docs/images/autopsies.png" alt="Autopsies: creator pulls by minutes after launch, and the creator study" /></td>
  </tr>
  <tr>
    <td><b>Certificates.</b> Every tag, every reason and the CMC field behind it, a price and liquidity chart through each follow-up, and the raw response for every number.</td>
    <td><b>Autopsies.</b> Every liquidity add and remove, the creator wallet's own swaps and what it still holds, with each transaction linked. The creator study adds them up.</td>
  </tr>
  <tr>
    <td><img src="docs/images/scoreboard.png" alt="Scoreboard: survival by tag with 95% ranges" /></td>
    <td><img src="docs/images/market.png" alt="Market: CoinMarketCap Fear and Greed dial and history" /></td>
  </tr>
  <tr>
    <td><b>Scoreboard.</b> Survival curves by tag with 95% Wilson ranges, what skipping every Red or buying only Greens would have done, and which signals predicted death.</td>
    <td><b>Market weather.</b> Hourly Fear and Greed, altcoin season, global metrics and SOL. Every tag is stamped with the mood it was made in, and every move is read against SOL.</td>
  </tr>
  <tr>
    <td><img src="docs/images/live.png" alt="Live view: tags and follow-ups as they land" /></td>
    <td><img src="docs/images/cmc.png" alt="Built on CoinMarketCap: every endpoint, what it powers, and live call counts" /></td>
  </tr>
  <tr>
    <td><b>Live view.</b> New tags, follow-ups and autopsies as they land, with toasts and an unread count.</td>
    <td><b>Built on CoinMarketCap.</b> All 15 endpoints mapped to the feature each one powers and what would stop existing without it, with live call counts.</td>
  </tr>
</table>

<details>
<summary><b>More features</b></summary>

<br>

- **Tag any address on demand** on Solana, BSC, Base or Ethereum, with the same certificate.
- **Watchlist.** Star any certificate; you get a notice when its follow-up lands. Stored in your browser, no account.
- **Docs page.** `/docs` lists every rule, served from the engine's own catalog. A test fails if the engine can give a reason the catalog does not list. Every endpoint has a live "Try it" button.
- **Embeds and feeds.** A live SVG badge per token, an Atom feed of new tags, and a CSV export with formula-safe cells.
- **Dashboard extras.** Command palette (⌘K or `/`), dark theme, Open Graph cards, reduced-motion support, and layouts that fit phones without sideways scrolling.

The reasoning behind each feature, and what was left out, is in [docs/FEATURES.md](docs/FEATURES.md).

</details>

## Does the tag work?

Everything below is live on the [scoreboard](https://day-zero-teal.vercel.app/app/scoreboard); the numbers grow every hour.

- In its first day Day Zero tagged **466** new Solana tokens. **149** were rugged within the hour, and **147** of those had been tagged **Red** first.
- Reds die more often than Greens, but most new tokens die whatever their tag. The tag does not find winners; it cuts how often you hold a dead one.
- In every rug autopsied so far, the creator's own wallet pulled the pool, a median of about **half an hour** after launch.
- Misses are on the front page: Greens that died and Reds that lived.

**Receipts.** Every CoinMarketCap response is stored with its endpoint, params, HTTP status, `error_code`, credits and a 12-character hash. Every certificate lists the receipts it was built from, and plan refusals are stored too, so a missing number is labelled rather than blank.

## Built on CoinMarketCap

| Endpoint | Powers | Credits |
|---|---|---|
| `GET /v1/dex/tokens/transactions` | Discovery: the live swap tape | 1 per 100 swaps |
| `GET /v1/dex/token` | Age check, price at tag, every follow-up | 1 |
| `GET /v1/dex/security/detail` | Contract rules, taxes, CMC risk level | 1 |
| `GET /v1/dex/token/pools` | Pool rules, locked and burned LP, rug grading | 1 |
| `POST /v1/dex/holders/list` | Top 100 holders, tags, funding sources: bundles and clusters | 1 |
| `GET /v1/dex/liquidity-change/list` | Autopsy: who pulled the pool, when, in which transaction | 1 |
| `GET /v1/dex/tokens/transactions?maker=` | Autopsy: the creator wallet's own buys and sells | 1 per 100, 0 if none |
| `POST /v1/dex/holders/detail` | Autopsy: what the creator still holds | 1, 0 when empty |
| `GET /v1/dex/holders/count` | Autopsy and study: the true holder count | 1 |
| `GET /v3/fear-and-greed/latest` · `/historical` | Market mood at tag time | 1 |
| `GET /v1/altcoin-season-index/latest` | Market weather | 1 |
| `GET /v1/global-metrics/quotes/latest` | Market cap, BTC dominance | 1 |
| `GET /v2/cryptocurrency/quotes/latest` | Each token's move read against SOL | 1 |
| `GET /v1/key/info` | Credit pacing | 0 |
| `GET /v1/dex/platform/list` | Chain ids and names | 0 |

Refused on the Basic plan and worked around: `dex/new/list` (1006), `k-line/candles` (1013), `holders/trend/list`, `tokens/trending/list`.

**Credits.** A tagged token costs 4 credits, plus 4 for its follow-ups and about 4 for its autopsy. Market weather costs 4 an hour. The collector paces itself from the key's real usage (`/v1/key/info`, 0 credits), spreading the month's remaining credits over the days left, so the same code keeps running on the free Basic plan after the hackathon.

## Run it locally

Requires **Node 24+**. No runtime dependencies: it uses Node's built-in SQLite, TypeScript stripping and test runner.

```bash
git clone https://github.com/codeswithroh/day-zero.git && cd day-zero
cp .env.example .env              # add your CMC_API_KEY
npm run collect                   # finds, tags, grades and autopsies tokens; leave it running
npm run serve                     # http://localhost:8787  (landing), /app (dashboard), /t/<chain>/<address>
npm test                          # runs offline on real CMC responses in test/fixtures
```

<details>
<summary><b>Settings</b></summary>

<br>

| Variable | Default | What it does |
|---|---|---|
| `CHAINS` | `solana` | Chains the collector watches |
| `DAILY_CREDITS` | `2500` | Hard ceiling per UTC day |
| `RESERVE_CREDITS` · `RESERVE_AFTER` | `6000` · `2026-12-10` | Credits kept back until a date |
| `MAX_AGE_HOURS` | `6` | Oldest token that gets a tag |
| `MIN_LIQ_USD` | `1000` | Least liquidity that gets a tag |
| `FORENSICS_DAILY` | `600` | Credits a day for autopsies |
| `WEATHER_MINUTES` | `60` | How often market weather is read |
| `TICK_SECONDS` · `PER_TICK_PROBES` | `60` · `6` | Collector pace |
| `PORT` · `DB_PATH` | `8787` · `data/dayzero.db` | Server and database |

</details>

**Deployment.** Railway runs `npm start` (`src/start.ts`): the collector and the API server in one service, sharing SQLite on a volume at `/data`. Vercel serves `web/` and forwards `/api/*` to Railway through `api/proxy.js`, deploying on every push to `main`.

## API

No key needed, CORS open. Full reference with live "Try it" buttons at [/docs](https://day-zero-teal.vercel.app/docs#api).

```bash
curl https://day-zero-teal.vercel.app/api/lookup/solana/<address>   # a token's stored tag, 0 credits
curl https://day-zero-teal.vercel.app/api/events?since=<ms>         # new tags, grades and autopsies
curl https://day-zero-teal.vercel.app/api/scoreboard                # survival and death rates by tag
curl https://day-zero-teal.vercel.app/api/autopsies                 # creator pulls, sells and holdings
curl https://day-zero-teal.vercel.app/api/study                     # the creator study and mood bands
curl https://day-zero-teal.vercel.app/api/cmc                       # every CMC endpoint with live call counts
```

Also: `/api/token/:chain/:address`, `/api/tokens?ids=`, `/api/weather`, `/api/receipts`, `/api/badge/:chain/:address.svg`, `/api/feed.atom`, `/api/export.csv`.

## Architecture

```
src/cmc.ts          API client: serialized calls, retry on 429/1008, a receipt for every response
src/discover.ts     new/list when the plan allows it, otherwise the swap tape
src/certificate.ts  four calls -> plain facts (LP and contract accounts removed from holder maths)
src/verdict.ts      the rules: a pure function from facts to a verdict with reasons
src/pipeline.ts     certify and store; follow-up grading; outcome definitions
src/forensics.ts    autopsies and the creator study
src/weather.ts      Fear and Greed, altcoin season, global metrics, SOL; mood study
src/cmcmap.ts       every endpoint, what it powers, joined with live receipts
src/scoreboard.ts   death rates with Wilson intervals, lift, tag-following policies, per-signal table
src/budget.ts       credit pacing from /v1/key/info
src/collector.ts    the long-running loop
src/server.ts       JSON API and static site
web/                landing, dashboard, certificate and docs pages (no build step)
test/               node:test suites over real CMC responses
```

## Honest limits

- **Plan.** The Basic plan refuses `dex/new/list`, so discovery reads the Solana swap tape and misses tokens that never trade against SOL. BSC and Base work in code but are off by default.
- **Selection.** Only tokens under 6 hours old with $1k+ liquidity are tagged. Tokens already dead when found are skipped, so they cannot flatter the scoreboard.
- **Too early is not clean.** If CMC has not scanned the contract or indexed holders yet, the best a token can get is Amber.
- **Frozen verdicts.** A tag never changes once a follow-up exists. The rules version is stamped on every certificate.
- **What the rules cannot see:** social reputation, the deployer's history on other chains, off-chain promises.
- **Not financial advice.** A record of what happened to tokens, not a recommendation to buy or sell.

## API feedback

<details>
<summary><b>Where the CoinMarketCap API got in the way, and what made this possible</b></summary>

<br>

1. **`/v1/dex/token-liquidity/query` returns `400 Parameter error` for every combination tried**, including the cURL example on its own docs page. Day Zero records its own liquidity snapshots instead.
2. **Plan tiers are not stated on the DEX endpoint pages.** `new/list`, `meme/list`, `gainer-loser/list`, `tokens/trending/list`, `tokens/batch-query` and `holders/tag_count` return 1006 on Basic; the only way to learn this is to call each one.
3. **`/v1/dex/new/list` on a 403 can return a CloudFront HTML page** instead of the usual JSON status body.
4. **Parameter names differ between sibling endpoints.** `security/detail` takes `platformName`; `token` and `token/pools` take `platform`; `holders/list` needs `platform` and a `tag`; `holders/count` wants `tokenAddress` where others want `address`.
5. **Holders are not sorted by share**, and bonding-curve and LP accounts appear among them. `tag_lp_contract` makes them filterable but is undocumented.
6. **`/v1/k-line/candles` and `/points` are listed for Basic but return 403 with error 1013.** Price paths come from Day Zero's own follow-ups.
7. **`holders/detail` answers `{"data":{}}` when the wallet holds none**, and charges 0 credits then: generous, but undocumented.
8. **`tokens/transactions` with `maker=` costs 0 credits when the wallet made no swaps**, which makes per-wallet forensics cheap. Worth saying on the docs page.
9. **What made this possible:** `holders/list` returning `fundingSource` and behavioural tags for each of the top 100 holders. That is what lets a 10-minute-old token be read for bundles and same-funder clusters, which no price feed can show.

</details>

## License

[MIT](LICENSE)
