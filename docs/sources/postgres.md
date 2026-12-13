# Postgres and Supabase

Feeds any widget from your own SQL query. The `pg` package is an optional dependency (`npm ci` installs it).

1. Create a read-only role, for example:
   ```sql
   create role dashboard login password '...';
   grant usage on schema public to dashboard;
   grant select on ledger to dashboard;
   ```
2. `.env`: `DATABASE_URL=postgres://dashboard:...@host:5432/db`
3. Config. Name the columns after the widget's fields, or map them with `fields`:

```js
pnl: [postgres({
  url: process.env.DATABASE_URL,
  query: "select title, amount, kind = 'income' as income, day as date from ledger order by day desc limit 500",
})],
```

Supabase: Project > Connect > copy a connection string (the pooler works). Supabase signs its certificates
with its own CA: download it (Database settings > SSL) and pass it, and leave `sslmode` out of the URL:

```js
import fs from "node:fs";
postgres({ url: process.env.DATABASE_URL, ssl: { ca: fs.readFileSync("secrets/supabase-ca.crt", "utf8") }, query: "..." })
```

Queries time out after 15 s. Each refresh opens one connection and closes it.
