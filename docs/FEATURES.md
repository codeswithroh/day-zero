# Day Zero: feature plan

Day Zero is meant to be trusted, so each feature below has to answer one question: does it make the tags easier to check, use or share? Features that only add surface are left out.

Data as of 6 Dec 2026: 251 live tags, 232 graded at 1 hour.

| Tag   | Graded | Dead at 1h |
| ----- | ------ | ---------- |
| Red   | 118    | 92%        |
| Amber | 70     | 83%        |
| Green | 44     | 68%        |

Most new tokens die whatever tag they get. The product has to say that plainly and show how much the tag still helps.

## Essential

These are the features the product cannot do without.

### 1. Life chart on every certificate

**What it is:** a chart of price and liquidity from the moment of tagging through the 1h, 6h, 24h and 72h follow-ups. It is drawn on a log scale, and the "died" zone (price down 80% or more) is shaded.

**Why it matters:** a certificate today lists numbers. The chart shows what happened at a glance, and the receipts are still one click away.

**Data:** the `checks` table already holds this, so it costs no credits.

### 2. Honest scoreboard

**What it adds:**
- A 95% Wilson interval on every death rate, so small samples look small.
- Survival curves: the share still alive at each follow-up, one line per tag.
- What following the tags would have done:
  - Skipping every Red avoids X% of deaths and loses Y% of survivors.
  - Buying only Greens keeps Z% of survivors.

**Why it matters:** a judge or trader can see the real lift without having to trust a single ratio.

### 3. Live wire

**What it is:** new tags and new grades appear as they happen.
- The Live view drops tags in as they are issued and lists each grade with its price move.
- The sidebar shows an unread count.

**How it works:** it polls `GET /api/events?since=` and uses the server's clock for the cursor. This works through the Vercel cache, where a stream would not.

### 4. Rules as data

**What it is:** `GET /api/rules` returns every rule from the same source the verdict engine runs on: its threshold, its points and the CMC field behind it.

**Where it shows:** the Docs page renders it.

**Why it can't drift:** a test fails if the engine emits a reason that is not in the catalog.

### 5. Public read API

**What it adds:**
- CORS on GET requests.
- `GET /api/lookup/:chain/:address`: the stored tag in a compact form, for bots. It costs 0 credits and never calls CMC.
- `GET /api/tokens?ids=`: a batch lookup.

**Documentation:** every endpoint is documented on `/docs`, with live "Try it" buttons.

### 6. Shareable embeds

**What it adds:**
- `GET /api/badge/:chain/:address.svg`: a live tag badge for READMEs, sites and Notion.
- Copy-ready Markdown and HTML snippets on every certificate page.
- Open Graph cards, so links preview properly on X and Telegram.

## Optional

These are worth having, and each one is small and self-contained.

### 7. Command palette

**What it is:** a palette opened with ⌘K or `/`. It jumps to any token, view or action from the keyboard.

### 8. Watchlist

**What it is:** a star on any certificate saves the token in this browser, with no account.

**What it shows:** the Watchlist view gives each watched token's progress through the four follow-ups. A notice appears when one of them is graded.

### 9. Exports and feeds

**What it adds:**
- CSV export of every live tag with its follow-ups (`/api/export.csv`).
- An Atom feed of new tags (`/api/feed.atom`), for feed readers and Telegram bots.

### 10. Dark mode

**What it is:** a dark theme for the dashboard. It follows the system setting, and a toggle overrides it.

## Not doing

These were considered and dropped.

| Idea | Why not |
| --- | --- |
| Accounts or email alerts | Accounts add friction, and email alerts need personal data. The watchlist and Atom feed cover the same need. |
| Price charts from other sources | Every number in Day Zero comes from a CMC receipt. A second source would break that. |
| A machine-learned score | The rules are readable and testable. The scoreboard is how they get better. |
