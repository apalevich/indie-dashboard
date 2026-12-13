# Contributing

## Adding a source

A source is a function that returns an object with a `name` and one method per widget it can feed:
`revenue()`, `pnl()`, `leads()`, `tasks()`. Each returns the widget's shape (see the README).
A task tracker can also have `addTask({ name, i, u })`, `updateTask(id, change)` and `doneTask(id)`,
so the Telegram bot can write to it.

1. Create `sources/<name>.mjs`. Call APIs with `getJson` from `load.mjs` (it has a 15 s timeout and
   puts the API's error text in the message). If two widgets use the same API answer, wrap the fetch in
   `memo(fn, 60_000)` so it runs once per refresh.
2. A table-like source (rows and columns) should take `fields`, call `checkFields(fields)` and turn each row
   into the dashboard's shape with `mapRow(row, fields)`. `tableSource(name, rows)` then makes it usable by
   every widget. See `sources/airtable.mjs`: it is 25 lines.
3. Export it from `sources/index.mjs` and add a commented example to `dashboard.config.example.mjs`.
4. Add a test to `test/sources.test.mjs` with a stubbed `fetch` (no real requests in tests), and a page in
   `docs/sources/`.

## Tests

`npm test`. The drawing tests compare every page with `test/fixtures/*.svg`. After a deliberate design change,
run `UPDATE_FIXTURES=1 npm test`, look at `npm run sample` output, and commit the new fixtures with the change.

The Kindle plugin's tap zones match the header in `draw.mjs` (2480 px wide, 150 px high).
Moving the header means changing `kindle/dashboard.koplugin/main.lua` and `miniapp.html` too.
