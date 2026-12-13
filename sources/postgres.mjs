// Postgres or Supabase: rows for any widget from your own SQL query. Use a read-only role.
import { checkFields, mapRow, tableSource } from "../rows.mjs";

/**
 * `url`: a connection string. `query`: e.g. "select title, amount, kind = 'income' as income, day as date from ledger".
 * `ssl`: passed to node-postgres, e.g. { ca: fs.readFileSync("supabase-ca.crt", "utf8") } for Supabase.
 */
export function postgres({ url, query, ssl, fields, name = "Postgres" } = {}) {
  checkFields(fields);
  async function rows() {
    if (!url || !query) throw new Error("url and query are required");
    const pg = await import("pg").catch(() => {
      throw new Error("the pg package is missing: npm install pg");
    });
    const client = new pg.default.Client({ connectionString: url, ssl, connectionTimeoutMillis: 15_000, statement_timeout: 15_000 });
    await client.connect();
    try {
      return (await client.query(query)).rows.map((r) => mapRow(r, fields));
    } finally {
      await client.end();
    }
  }
  return tableSource(name, rows);
}
