# Indie Dashboard

One screen for a solo founder: MRR against your goals, an Eisenhower matrix of tasks, P&L and follow-ups.
It reads your own tools (Stripe, LemonSqueezy, Notion, Google Sheets, Airtable, Postgres, Todoist, Linear,
or any CSV/JSON) and shows the result on a web page, in Telegram, on a jailbroken Kindle or on an e-ink frame.

Self-hosted, one person per install. Node 22, one required dependency.

| PROGRESS | P&L | CRM |
|---|---|---|
| ![MRR goal ladder and Eisenhower matrix](docs/screenshots/progress-1.png) | ![Income, losses and entries](docs/screenshots/pnl-1.png) | ![Follow-up cards, due ones in black](docs/screenshots/crm-1.png) |

On a phone held sideways (web page or Telegram mini app):

![The PROGRESS tab in the wide phone layout](docs/screenshots/phone.png)

## What you see

- **PROGRESS**: your MRR and subscriber count, a ladder of MRR goals you pick, and your tasks placed by
  importance and urgency.
- **P&L**: this month and all time (income, losses, net), then every entry, newest first. Payments from
  Stripe or LemonSqueezy appear by themselves; add expenses from a sheet, a database or Notion.
- **CRM**: people to follow up with, soonest first. Cards due today or earlier are black.

If a source fails, the dashboard keeps its last good data and says so at the bottom of the page.

### Your goals

The ladder shows the MRR goals you set in `dashboard.config.mjs`. The example has placeholders; replace them:

```js
goals: [
  { mrr: 800, name: "Covers my costs" },
  { mrr: 3000, name: "Quit the day job", note: "by summer" },
],
```

`mrr` is in your dashboard's currency, `note` is optional, any order works, and `goals: []` hides the ladder.
Restart the server after editing.

## Install

You need Node.js 22 or newer and a machine that stays on: a small VPS, a Raspberry Pi or a home server.
To just try it, your laptop is enough.

```bash
git clone https://github.com/apalevich/indie-dashboard.git
cd indie-dashboard
npm ci
cp dashboard.config.example.mjs dashboard.config.mjs
cp .env.example .env
```

Open `.env` and set `DASHBOARD_TOKEN` to a long random string (`openssl rand -hex 24` makes one) and `TZ` to
your time zone. Then:

```bash
npm run doctor   # asks every source once and prints what came back
npm start        # Dashboard on http://127.0.0.1:4010/
```

Open http://127.0.0.1:4010/ and type the token once; the browser remembers it. The example config reads the
files in `examples/`, so you see a working dashboard before connecting anything.

### Connect your tools

Edit `dashboard.config.mjs`: each widget takes a list of sources, and keys go in `.env`. The example config
has a commented line for every source. Run `npm run doctor` after each change.

| Source | Feeds | Setup |
|---|---|---|
| Stripe | MRR, P&L | [docs/sources/stripe.md](docs/sources/stripe.md) |
| LemonSqueezy | MRR, P&L | [docs/sources/lemonsqueezy.md](docs/sources/lemonsqueezy.md) |
| Notion | any widget | [docs/sources/notion.md](docs/sources/notion.md) |
| Google Sheets | any widget | [docs/sources/sheets.md](docs/sources/sheets.md) |
| Airtable | any widget | [docs/sources/airtable.md](docs/sources/airtable.md) |
| Postgres, Supabase | any widget | [docs/sources/postgres.md](docs/sources/postgres.md) |
| CSV or JSON, file or URL (n8n, Zapier, your script) | any widget | [docs/sources/csv-json.md](docs/sources/csv-json.md) |
| Todoist | tasks, the bot can write back | [docs/sources/todoist.md](docs/sources/todoist.md) |
| Linear | tasks, the bot can write back | [docs/sources/linear.md](docs/sources/linear.md) |
| The Telegram bot's own list | tasks | [docs/sources/telegram.md](docs/sources/telegram.md) |

Sources of the same widget are merged: Stripe and LemonSqueezy MRR add up, Todoist tasks and the bot's tasks
share one matrix. The fields each widget needs:

| Widget | Fields |
|---|---|
| `revenue` | `mrr`, `subscribers` |
| `pnl` | `title`, `income` (true or false), `amount` (always positive), `date` (YYYY-MM-DD) |
| `leads` | `name`, `channel`, `who`, `state`, `next` (date of the next action) |
| `tasks` | `name`, `i` (importance 0 to 10), `u` (urgency 0 to 10) |

Table sources take `fields` to map your column names, for example
`fields: { title: "Item", amount: "Sum", income: { field: "Type", equals: "Income" } }`.
A tool without a ready source can be added in a few lines of the config:

```js
const paddle = {
  name: "Paddle",
  revenue: async () => ({ mrr: await myPaddleMrr(), subscribers: 4 }),
};
export default { revenue: [paddle] /* ... */ };
```

### Keep it running

With [PM2](https://pm2.keymetrics.io/):

```bash
npm install -g pm2
pm2 start server.mjs --name indie-dashboard
pm2 save && pm2 startup   # start again after a reboot
```

Or with systemd, in `/etc/systemd/system/indie-dashboard.service`:

```ini
[Unit]
Description=Indie Dashboard
After=network-online.target

[Service]
User=dashboard
WorkingDirectory=/home/dashboard/indie-dashboard
ExecStart=/usr/bin/node server.mjs
Restart=always

[Install]
WantedBy=multi-user.target
```

### Open it from your phone

The server listens on 127.0.0.1 only. Put a reverse proxy with HTTPS in front of it. With
[Caddy](https://caddyserver.com/), a `Caddyfile` of two lines gets a certificate by itself:

```
dash.example.com {
	reverse_proxy 127.0.0.1:4010
}
```

With nginx, proxy a location to `http://127.0.0.1:4010/` inside a server block that already has TLS.

### Telegram, Kindle and e-ink frames

- **Telegram**: a private bot for tasks with a "Dashboard" button that opens the page as a mini app.
  [docs/sources/telegram.md](docs/sources/telegram.md)
- **Kindle** (jailbroken, with KOReader): [docs/kindle.md](docs/kindle.md)
- **E-ink frames** that show a picture from a URL (TRMNL, Inkplate and others): set `PNG_TOKEN` in `.env`, then
  point the frame at `https://dash.example.com/png/progress-1.png?width=800&key=YOUR_PNG_TOKEN`.
  Pages are `progress-1`, `pnl-1`, `crm-1` (and `-2`, `-3` when a tab has more). `layout=wide` gives the phone
  layout. Prefer an `Authorization: Bearer` header where the device allows it: a key in the URL lands in proxy logs.
- **PNG files**: `npm run render` writes every page to `out/`; `npm run sample` draws fake data with the example config.

### Update

```bash
git pull && npm ci && npm test && pm2 restart indie-dashboard
```

Your `dashboard.config.mjs`, `.env`, task list and cache are git-ignored, so updates don't touch them.

## Customize it with a coding agent

[AGENTS.md](AGENTS.md) (and [CLAUDE.md](CLAUDE.md) for Claude Code) tell a coding agent how this project fits
together. Open the folder in Claude Code, Codex, Cursor or similar and ask in plain words, for example
"connect my Stripe and a Google Sheet with expenses", "add Paddle as a revenue source", or
"show euros and change my goals".

To set everything up in one go, paste this into the agent:

```text
Read AGENTS.md, then help me set up this dashboard for my business. Interview me one question at a time:
1. My currency and time zone.
2. My MRR goals: for each, the monthly revenue and what reaching it means to me (a name, and an optional note).
3. Where my data lives: subscriptions and payments, expenses, the people I follow up with, and my tasks.
   For each tool I name, read its page in docs/sources/; if there is none, suggest the json source or an
   inline source in the config.
Then write dashboard.config.mjs from the example, with my goals and sources, and remove the example sources
my real ones replace. Add every key the sources need to .env with an empty value and tell me where to get
each one and which read-only scope to pick; I will paste the keys myself, so never ask for them in chat.
When I say the keys are in, run npm run doctor, fix column names in fields from its output, and repeat
until every source loads. Finish by running npm test and telling me how to open the dashboard.
```

## Security

- Only your Telegram account (signed mini app data, valid for an hour) or someone with `DASHBOARD_TOKEN` gets
  data. `PNG_TOKEN` is separate and only reads pictures. Without a token set, that way in is closed.
- Keys stay in `.env`. Use read-only keys: a Stripe restricted key, a read-only database role, a sheet shared
  read-only with a service account.
- `cache.json` keeps the last good data of every source on disk (mode 600).

## Development

`npm test` runs every test without network access. To add a source, see [CONTRIBUTING.md](CONTRIBUTING.md).

Code: MIT. Font: JetBrains Mono, SIL Open Font License (`fonts/OFL.txt`).
