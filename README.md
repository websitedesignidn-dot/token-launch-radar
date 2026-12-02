# Token Launch Radar

[![token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/websitedesignidn-dot/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/websitedesignidn-dot/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01)

An entry for the [make.fun token-radar-01 bounty](https://make.fun/bounty/token-radar-01): a program that reads a sealed DefiLlama snapshot of 758 protocols and writes a dashboard ranking 197 pre-token protocols — every one of the 40 on the watchlist, plus 157 early finds outside it — by what a token launch would be worth if each protocol's record stayed as it is.

## The model (radar-2)

Implied value follows only from the snapshot's own figures — no protocol name is ever special-cased:

```
implied = round(TVL^0.9 x 2.0 x (1 + clamp(change_7d, -50, 150)/100 x 0.8)
                x (0.55 + min(age_days, 1460)/1460 x 0.45)
                x (1 + 0.04 x min(chains, 6)))
```

TVL is damped (size alone does not win), seven-day growth is clamped, age counts how long a protocol has run with no token, and running on more chains adds a small breadth bonus. Protocols whose token already trades are kept apart in a separate "Live tokens" set, shown with the market's own capitalisation — never mixed into the ranked board. A protocol is called pre-token when its record carries no token (no CoinGecko id, no ticker, no market cap), never a claim that it has none.

Each board row carries six farm steps, generated from that protocol's own category, chains, TVL and age, each stating what it costs and how long it takes.

## The dashboard

A static page that renders with no network (`dashboard/index.html` + `app.css` + `app.js`, data from `data.js`):

- A sortable board (rank, implied value, TVL, 7-day change, age)
- Filters: text search, category, pre-token / live-token toggle, minimum TVL
- A detail view per protocol (`#/protocol/<slug>`) with its figures, the model breakdown and its farm steps
- A "How the value is modelled" section stating the formula and constants

## Run it

Requires Node.js 22.18 or later. Nothing is installed; the program uses the standard library only.

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to>/snapshot.json
```

That writes `out/board.json`, `out/data.js`, `out/dashboard/`, `out/screenshots/` and `out/dossier.json`. Run it twice to two different output directories: the outputs are byte-identical (the grader runs it twice).

## Layout

- `main.ts` — entrypoint: reads the snapshot, writes the board, data, dashboard, screenshots and dossier
- `lib/model.ts` — the radar-2 value model, the board builder and the farm-plan generator
- `vendor/makefun-board.ts` — the official make.fun dossier library, used as shipped
- `dashboard/` — the static page
- `screenshots/` — the board, a protocol detail view and a filtered view

## Disclaimer

Implied values are this entry's own claim, not a prediction that a token will be issued, when it will be issued, or what it would trade at. Nothing here is investment advice.

---

Built for the make.fun token-radar-01 bounty — [enter or follow it here](https://make.fun/?ref=6znvc008&utm_source=github&utm_medium=readme&utm_campaign=token-radar-01).
