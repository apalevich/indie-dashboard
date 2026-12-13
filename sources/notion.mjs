// Notion database: rows for any widget. Give the integration read access to the database,
// then map widget keys to property names in `fields`.
import { getJson } from "../load.mjs";
import { checkFields, mapRow, tableSource } from "../rows.mjs";

/** Plain value of a Notion property: text, number, boolean, a date's start or a select's name. */
export function notionValue(p) {
  if (!p) return undefined;
  const v = p[p.type];
  switch (p.type) {
    case "title":
    case "rich_text": return v.map((t) => t.plain_text).join("");
    case "select":
    case "status": return v?.name ?? null;
    case "multi_select": return v.map((o) => o.name).join(", ");
    case "date": return v?.start ?? null;
    case "formula": return notionValue(v);
    case "unique_id": return v.number;
    default: return v; // number, checkbox, url, email, phone_number, and formula's string/number/boolean
  }
}

/** `dataSource` is the data source ID (Notion API 2025-09-03), shown in the database's menu. */
export function notion({ token, dataSource, fields, name = "Notion" } = {}) {
  checkFields(fields);
  async function rows() {
    if (!token || !dataSource) throw new Error("token and dataSource are required");
    const out = [];
    let cursor;
    do {
      const body = await getJson(`https://api.notion.com/v1/data_sources/${dataSource}/query`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Notion-Version": "2025-09-03", "Content-Type": "application/json" },
        body: JSON.stringify({ page_size: 100, start_cursor: cursor }),
      });
      out.push(...body.results.map((r) => mapRow(r.properties, fields, (props, column) => notionValue(props[column]))));
      cursor = body.has_more ? body.next_cursor : undefined;
    } while (cursor);
    return out;
  }
  return tableSource(name, rows);
}
