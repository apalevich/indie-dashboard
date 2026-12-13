// Airtable: rows for any widget. A personal access token with data.records:read on the base.
import { getJson } from "../load.mjs";
import { checkFields, mapRow, tableSource } from "../rows.mjs";

/** `base`: "app…" from the base's URL; `table`: its name or ID; `view` (optional) filters and sorts. */
export function airtable({ token, base, table, view, fields, name = "Airtable" } = {}) {
  checkFields(fields);
  async function rows() {
    if (!token || !base || !table) throw new Error("token, base and table are required");
    const out = [];
    let offset;
    do {
      const query = new URLSearchParams({ pageSize: "100", ...(view && { view }), ...(offset && { offset }) });
      const body = await getJson(`https://api.airtable.com/v0/${base}/${encodeURIComponent(table)}?${query}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      out.push(...body.records.map((r) => mapRow(r.fields, fields)));
      offset = body.offset;
    } while (offset);
    return out;
  }
  return tableSource(name, rows);
}
