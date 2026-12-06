# Day Zero

**Every new token gets a birth certificate in its first hours. Then we check whether we were right.**

Most new tokens on a DEX are dead within a day. A buyer has minutes to decide, and the warnings they get either fire on everything or on nothing. Day Zero reads what CoinMarketCap knows about a token in its first hours, stamps it **RED**, **AMBER** or **GREEN** with the reason and the API field behind each line, and then comes back at 1, 6, 24 and 72 hours to record what actually happened. The scoreboard is public, so you can see whether the stamp is worth anything.

**Live: https://day-zero-teal.vercel.app** (dashboard at [/app](https://day-zero-teal.vercel.app/app))

Built for **Build with CMC: API Hackathon, Round 2** · Track: **Markets and Trading Tools**

## What it does

1. **Finds tokens in their first hours.** It reads Solana's live swap tape and keeps tokens trading on launchpads (pump.fun, PumpSwap, Meteora, LaunchLab and others). It spends one credit on an age check and only certifies tokens under 6 hours old with at least $1k of liquidity.
2. **Issues a birth certificate.** Four CoinMarketCap calls: token detail, security scan, pools, and the top 100 holders with their tags and funding sources.
3. **Stamps a verdict with plain rules.** No model. Each reason names its CMC field. What it looks for:
   - one wallet, or one *funder* behind several wallets, holding a large share of supply (`holders/list` `fundingSource`)
   - launch bundlers and snipers still holding (`tag_initial_bundler`, `tag_sniper`)
   - a live mint or freeze authority, a honeypot, or a trade tax (`security/detail`)
   - a pool the creator can pull (`token/pools` `lr`/`br`) versus a launchpad curve they cannot
   - thin liquidity, and a first hour with almost no real traders (`token` `sts`)
4. **Grades every call later.** At 1h, 6h, 24h and 72h it reads the token again and labels it **ALIVE**, **DIED** (price down 80% or more, or under $1k of liquidity), **RUGGED** (a creator-controlled pool lost 90% of its liquidity) or **VANISHED** (CMC no longer has it).
5. **Publishes the scoreboard.** For each tag it shows:
   - survival curves
   - death rates with 95% Wilson intervals
   - what skipping every Red or buying only Greens would have done
   - which signals actually predicted death
6. **Checks any address on demand** and shows the same certificate, with links to every raw response.

## Features

- **Autopsies.** After its 1-hour check, every tag is autopsied from four more CMC endpoints: every liquidity add and remove (`liquidity-change/list`), the creator wallet's own swaps (`tokens/transactions?maker=`), what the creator still holds (`holders/detail`) and the true holder count (`holders/count`). Each certificate gets a one-line verdict ("the creator put in $12.3k of liquidity, then pulled $31.5k out 14 min after launch") with every transaction linked.
- **Creator study.** `/app/autopsies` adds the autopsies up: how many rugs the creator pulled themself, the median minutes from launch to the pull, and the death rate for tokens where the creator did, or did not, pull, sell or keep a stake, with 95% intervals.
- **Market weather.** Once an hour the collector reads CMC's Fear and Greed index, altcoin season index, global metrics and the SOL quote. Every tag is stamped with the reading before it, every follow-up shows SOL's move over the same window, and `/app/market` shows the death rate by market mood.
- **Built on CoinMarketCap.** `/app/cmc` maps all 15 endpoints to the feature each one powers and what would stop existing without it, with live call counts from the receipts.
- **Certificates.** Every certificate charts price and liquidity from the tag through each follow-up, on a log scale. The "died" zone is shaded.
- **Live view.** New tags drop in as they are issued, and each follow-up is listed as it lands. An unread count shows in the sidebar.
- **Watchlist.** Star any certificate to watch it. A notice appears when one of its follow-ups lands. The list is kept in your browser, with no account.
- **Docs page.** `/docs` lists every rule, served from the engine's own catalog. A test fails if the engine can give a reason the catalog does not list. Every endpoint has a live "Try it" button.
- **Read API.** No key is needed, and CORS is open.
  - `/api/lookup/:chain/:address` returns a token's stored tag and costs 0 credits.
  - `/api/events?since=` returns new tags and grades.
  - `/api/tokens?ids=` looks up several tokens in one call.
- **Embeds and feeds.**
  - A live SVG badge per token (`/api/badge/:chain/:address.svg`).
  - An Atom feed of new tags (`/api/feed.atom`).
  - A CSV export of every tag (`/api/export.csv`). Cells that a spreadsheet would run as formulas are neutralised.
- **Dashboard extras.** A command palette (⌘K or `/`), a dark theme, and Open Graph cards for link previews.

The reasoning behind each feature, and what was left out, is in [docs/FEATURES.md](docs/FEATURES.md).

## Receipts

Every CMC response is stored with its endpoint, params, HTTP status, `error_code`, credits charged and a 12-character hash. Every certificate lists the receipts it was built from; click one to see the raw body. Plan refusals (1006) are stored too, so a missing number is labelled rather than silently blank.

## CoinMarketCap endpoints used

| Endpoint | Used for | Credits | Basic plan |
|---|---|---|---|
| `GET /v1/dex/tokens/transactions` | live swap tape for discovery | 1 per 100 swaps | yes |
| `GET /v1/dex/token` | age, price, liquidity, market cap, 1h trading stats; every follow-up | 1 | yes |
| `GET /v1/dex/security/detail` | contract risks, taxes, CMC risk level | 1 | yes |
| `GET /v1/dex/token/pools` | pools, venue, LP locked/burned rate | 1 | yes |
| `POST /v1/dex/holders/list` (`tag: tag_all`) | top 100 holders, tags, funding source | 1 | yes |
| `GET /v1/dex/liquidity-change/list` | autopsy: every liquidity add and remove, with wallet and transaction | 1 | yes |
| `GET /v1/dex/tokens/transactions?maker=` | autopsy: the creator wallet's own buys and sells | 1 per 100 swaps, 0 if none | yes |
| `POST /v1/dex/holders/detail` | autopsy: what the creator still holds | 1, 0 when empty | yes |
| `GET /v1/dex/holders/count` | autopsy: true holder count | 1 | yes |
| `GET /v3/fear-and-greed/latest`, `/historical` | market mood at tag time | 1 | yes |
| `GET /v1/altcoin-season-index/latest` | market weather | 1 | yes |
| `GET /v1/global-metrics/quotes/latest` | market cap, BTC dominance | 1 | yes |
| `GET /v2/cryptocurrency/quotes/latest` (SOL) | each token's move read against SOL's | 1 | yes |
| `GET /v1/k-line/candles` | price candles | – | **no (1013)** |
| `POST /v1/dex/new/list` | newly launched tokens (used automatically when the plan allows) | – | **no (1006)** |
| `GET /v1/dex/platform/list` | chain ids and names | 0 | yes |
| `GET /v1/key/info` | plan, monthly and daily usage for credit pacing | 0 | yes |

A certified token costs 4 credits, plus 4 more for the follow-ups and about 4 for its autopsy (capped by `FORENSICS_DAILY`, 600 a day). Market weather costs 4 credits an hour. The collector paces itself from the key's real usage (`GET /v1/key/info`, 0 credits): it spreads the month's remaining credits across the days left, keeps a reserve until a set date, and never spends a day's allowance before that day is over. `DAILY_CREDITS` is a hard ceiling. The same code keeps running on the free Basic plan after the hackathon.

## Run it

Requires Node 24+. There are no runtime dependencies: it uses Node's built-in SQLite, TypeScript stripping and test runner.

```bash
cp .env.example .env              # add your CMC_API_KEY
npm run collect                   # finds, certifies and grades tokens; leave it running
npm run serve                     # http://localhost:8787 (landing), /app (dashboard), /t/<chain>/<address> (certificate)
npm test                          # runs offline on real CMC responses in test/fixtures
```

Settings (environment variables): `CHAINS` (default `solana`), `DAILY_CREDITS`, `MAX_AGE_HOURS`, `MIN_LIQ_USD`, `TICK_SECONDS`, `PER_TICK_PROBES`, `CHECK_DAILY_CREDITS`, `RESERVE_CREDITS`, `RESERVE_AFTER`, `PORT`, `DB_PATH`.

## Deployment

- **Railway** runs `npm start` (`src/start.ts`): the collector and the API server in one service, sharing a SQLite file on a volume at `/data`. On first boot it restores the database from `SEED_DB_URL` if the volume is empty. Variables: `CMC_API_KEY`, `DB_PATH=/data/dayzero.db`, `SEED_DB_URL`, `CHAINS`.
- **Vercel** serves `web/` as static pages and forwards `/api/*` to the Railway service through `api/proxy.js` (`ORIGIN_URL`). It deploys on every push to `main`.

## Layout

```
src/cmc.ts          API client: serialized calls, retry on 429/1008, a receipt for every response
src/discover.ts     new/list when the plan allows it, otherwise the swap tape
src/certificate.ts  four calls -> plain facts (LP and contract accounts removed from holder maths)
src/verdict.ts      the rules; pure function from facts to a verdict with reasons
src/pipeline.ts     certify + store; follow-up grading; outcome definitions
src/scoreboard.ts   death rates with Wilson intervals, lift, tag-following policies, per-signal table
src/publish.ts      SVG badge, Atom feed, CSV export (escaped, formula-safe)
src/budget.ts       credit pacing from /v1/key/info
src/collector.ts    the long-running loop
src/insights.ts     read-only views for the site (births, deaths, case files, status)
src/server.ts       JSON API + static site
web/index.html      landing page, built from live data
web/app.html        dashboard: overview, live, registry, tag a token, scoreboard, outcomes, receipts, status, watchlist
web/cert.html       shareable certificate page with badge embed
web/docs.html       rules, grading, API reference with live calls
web/assets/         design system, the tag component, page scripts (no build step)
test/               node:test suites over real CMC responses
```

## Honest limits

- **Plan.** The key used during development was on the Basic plan, which refuses `/v1/dex/new/list`. Discovery therefore uses the Solana swap tape, which misses tokens that never trade against SOL. BSC and Base are supported in the code but switched off by default, because their WBNB/WETH tapes are mostly established tokens.
- **Selection.** Only tokens under 6 hours old with at least $1k of liquidity are certified. Tokens already dead when found ("stillborn") are skipped, so they cannot flatter the scoreboard.
- **Too early is not clean.** If CMC has not scanned the contract or indexed the holders yet, a token can get Amber at best, never Green.
- **Frozen verdicts.** A verdict is never changed after a follow-up exists. The rules version is stamped on every certificate.
- **What the rules cannot see:** social reputation, the deployer's history on other chains, and off-chain promises.
- **Not financial advice.** This is a record of what happened to tokens, not a recommendation to buy or sell anything.

## API feedback: where the API got in the way

1. **`/v1/dex/token-liquidity/query` returns `400 Parameter error` for every combination tried**, including the exact cURL example on its own docs page (USDC on Ethereum, `limit=10`). Liquidity history would let the project grade tokens retroactively; instead it records its own snapshots.
2. **Plan tiers are not stated on the DEX endpoint pages.** `new/list`, `meme/list`, `gainer-loser/list`, `tokens/trending/list`, `tokens/batch-query` and `holders/tag_count` all return 1006 on Basic. `holders/list`, `security/detail`, `token`, `token/pools` and `tokens/transactions` work. The only way to learn this is to call each one.
3. **`/v1/dex/new/list` on a 403 can return a CloudFront HTML page instead of the usual JSON status body**, so clients have to handle non-JSON errors.
4. **Parameter names differ between sibling endpoints.** `security/detail` takes `platformName`; `token`, `token/pools` and `token-liquidity/query` take `platform`; `holders/list` needs `platform` *and* a `tag` (without `tag` it returns a bare `400 Parameter error`). `holders/count` wants `tokenAddress` where the others want `address`.
5. **Holders are not sorted by share**, and the bonding-curve and LP accounts appear among them. `tag_lp_contract` makes them filterable, which is good, but it is not documented.
6. **`/v1/k-line/candles` and `/v1/k-line/points` are listed for Basic in the docs, but return 403 with error 1013** ("plan doesn't support historical data access for Dex API"). Price paths therefore come from Day Zero's own follow-ups rather than candles.
7. **`holders/detail` answers `{"data":{}}` when the wallet holds none**, rather than a zero position or a null. It is also charged 0 credits then, which is generous but undocumented.
8. **`tokens/transactions` with `maker=` costs 0 credits when the wallet made no swaps.** That makes per-wallet forensics cheap, and it would be worth saying on the docs page.
9. **What made this possible:** `holders/list` returning `fundingSource` and behavioural tags for each of the top 100 holders. That is what lets a 10-minute-old token be read for bundles and same-funder clusters, which no price feed can show.

## License

MIT
