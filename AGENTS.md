# AGENTS.md

Guide for coding agents helping someone customize their Indie Dashboard: connect their tools, map their
columns, add a source, change goals or the look. Read this first, then the files a task touches.

## What this is

A self-hosted dashboard for one founder. Node 22, ES modules, no build step, one required dependency
(`@resvg/resvg-js`; `pg` is optional). Four widgets are drawn as SVG on three tabs and shown on a web page,
in a Telegram mini app, on a Kindle and as PNGs for e-ink frames.

| File | Role |
|---|---|
| `dashboard.config.mjs` | **The user's config** (git-ignored; created from `dashboard.config.example.mjs`). Most requests end here. |
| `.env` | The user's keys and settings (git-ignored; template `.env.example`). |
| `sources/*.mjs` | One file per tool. `sources/index.mjs` exports them all. |
| `rows.mjs` | `mapRow`, `checkFields`, `tableSource`: column mapping for table-like sources. |
| `load.mjs` | `getJson` (15 s timeout), `memo`, per-source cache and merging (`loadData`). |
| `config.mjs` | Loads `.env` and the config, checks it at startup. |
| `draw.mjs` | All drawing. `sample.mjs` is fake data for it. |
| `server.mjs` | Entry point: web page, PNG endpoint, Telegram bot. `web.mjs`, `bot.mjs`, `tasks.mjs` do the work. |
| `render.mjs`, `refresh.sh`, `kindle/` | PNG files, and the Kindle's way to fetch them over SSH. |
| `docs/sources/*.md` | Setup steps per tool: where the key comes from, which fields. |

## The data contract

Each widget in the config is a list of sources; results are merged (revenue adds up, rows are joined).

| Widget | Shape |
|---|---|
| `revenue` | `{ mrr, subscribers }` |
| `pnl` | `[{ title, income: boolean, amount: number \| null, date: "YYYY-MM-DD" \| null }]`, amounts positive |
| `leads` | `[{ name, channel, who, state, next: "YYYY-MM-DD" \| null }]` |
| `tasks` | `[{ id, name, i, u }]`, importance and urgency 0 to 10 |

A source is an object `{ name, revenue?, pnl?, leads?, tasks? }` whose methods are async and return those
shapes. A task store for the bot also has `addTask({ name, i?, u? })`, `updateTask(id, change)`,
`doneTask(id)`, each returning the task (or null if it is gone).

## Common requests

**"Connect my <tool>"**
1. Read `docs/sources/<tool>.md`. If there is no such page, see "A tool without a source" below.
2. Add the source to `dashboard.config.mjs` (create it from the example if missing), reading keys with
   `process.env.NAME`. Add the variable name to `.env` with an empty value and ask the user to paste the key
   in themselves. Never ask for keys in chat, never print them.
3. Run `npm run doctor`. It prints each source's row count and first row, or its error. Use its output to fix
   column names in `fields`, instead of guessing.
4. Remove the example sources (`examples/*.csv`, `examples/revenue.json`) from widgets the real source covers.

**"My columns are called differently"**: `fields` maps widget keys to columns:
`{ title: "Item", amount: "Sum", date: "When", income: { field: "Type", equals: "Income" } }`.
`{ income: { value: false } }` sets a constant (an expenses-only sheet). Unknown keys fail at startup.

**A tool without a source**
- For this user only: an inline source in `dashboard.config.mjs`, e.g.
  `{ name: "Paddle", revenue: async () => ({ mrr, subscribers }) }`. Fetch with `getJson` from `./load.mjs`.
- To share it: `sources/<tool>.mjs` following `CONTRIBUTING.md`, exported from `sources/index.mjs`, with a
  test in `test/sources.test.mjs` that stubs `fetch`, and a page in `docs/sources/`. `sources/airtable.mjs`
  is the shortest model for table-like APIs, `sources/stripe.mjs` for revenue.
- If the user already runs n8n, Zapier or a script, the `json({ url })` source may need no code at all:
  one JSON object with `revenue`, `pnl`, `leads`, `tasks` keys feeds every widget.

**Goals, currency, time zone**: `goals: [{ mrr: 500, name: "Ramen profitable", note: "optional" }]`
(sorted for you; an empty list hides the ladder), `currency: "EUR"` (ISO code, checked at startup), `TZ` in `.env`.

**Bot tasks in Todoist or Linear**: keep the source in a const, list it under `tasks`, and set
`bot: { tasks: thatConst }`. Mapping between priority/due date and importance/urgency is in
`sources/scale.mjs` and is lossy by design.

**Change the look** (`draw.mjs`)
- Pages are 2480 px wide; 1860 px high on the Kindle (`KINDLE`), 1150 px on a phone held sideways (`WIDE`).
  Both layouts must fit: `test/draw.test.mjs` checks the wide one stays inside its height.
- Black, white and grays only: the main targets are e-ink screens.
- The font is monospaced (JetBrains Mono, 0.6 em per character), so text widths are arithmetic. Keep using
  `cut()` and `wrap()` for text from user data.
- The 150 px header has tap zones that `miniapp.html` and `kindle/dashboard.koplugin/main.lua` repeat.
  Moving tabs or buttons means changing those two files too. Adding a tab touches `drawAll`, both tab lists and
  the file checks in `kindle/pull.sh`.
- After a deliberate change: `UPDATE_FIXTURES=1 npm test`, then look at `npm run sample` output in `out/`.

## Rules

- Never commit or print `.env`, `dashboard.config.mjs`, `secrets/`, `cache.json`, `tasks.json`,
  `bot-state.json`. They are git-ignored; keep it that way. `cache.json` holds the user's business data.
- Prefer read-only keys and say which scope to pick (see the source's doc page).
- The server listens on 127.0.0.1 behind a reverse proxy. Don't change `HOST`, the token checks in `web.mjs`
  or `checkInitData` unless the user asks, and then explain what it exposes.
- No new dependencies for what Node 22 has (`fetch`, `crypto`, `node:test`). Every external call goes through
  `getJson` or has its own timeout.
- Match the code style: small files, plain functions, a comment only where the reason isn't obvious.

## Check your work

```bash
npm test          # no network; must pass
npm run doctor    # the user's real sources
npm run sample    # PNGs of fake data in out/, for layout changes
npm start         # http://127.0.0.1:4010/, token from .env
```

If the server runs under PM2 or systemd, restart it after config changes (`pm2 restart indie-dashboard`).

## Working on the project itself

For changes to the code rather than one person's install.

**Decisions to keep** (change only with the owner's say-so):
- Self-hosted, one person per install: no accounts, no OAuth flows, no stored third-party tokens.
- The config is JavaScript, so a source can be an inline function; keys stay in `.env`.
- A source is a plain object with widget methods. Table-like sources share `mapRow`/`tableSource`
  instead of each parsing columns its own way.
- One required dependency. `pg` is optional and loaded only when the Postgres source runs.
- Drawing output is locked by `test/fixtures/*.svg`; a fixture changes only with a deliberate design change.
- Stripe is pinned to API version `2024-06-20`: later versions removed `charge.invoice`, `invoice.tax` and
  `subscription.discount`, which `sources/stripe.mjs` reads.
- `refresh.sh` must work over a bare SSH session where the system `node` is old (it picks the first Node 22+);
  `test/refresh.test.mjs` runs it that way.

**Known gaps**, in rough order of value:
- Stripe, Google Sheets, Airtable, Postgres, Todoist and Linear are tested only against stubbed APIs, not
  real accounts. Todoist's way to clear a due date (`due_string: "no date"`) is not confirmed by its docs.
- Stripe MRR ignores discounts other than "forever" coupons, several discounts on one subscription, and
  tiered or metered prices; one currency per dashboard.
- Numbers like "1.200,50" parse wrong; CSV is comma-separated only.
- The Kindle fetches pages over SSH only. An HTTPS mode needs `curl` or `wget` on the device (unchecked).
- Small e-ink frames get the 2480 px layout scaled down; there is no compact layout.
- The server answers GET and POST only: check headers with `curl -s -D - -o /dev/null URL`, not `curl -I`.
