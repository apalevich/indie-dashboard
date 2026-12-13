// Turns a source's raw rows into the dashboard's shapes. `fields` maps a widget key to a column:
//   { title: "Title", amount: "Amount", income: { field: "Type", equals: "Income" }, ... }
//   { income: { value: false } } sets a constant (an expenses-only sheet).
// Without `fields`, columns named like the keys are used as they are.

const text = (v) => (v == null ? "" : String(v));
// shortcut: "1.200,50" style numbers parse wrong; add a locale option if someone needs it.
const number = (v) => {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : Number(String(v).replace(/[^\d.-]/g, ""));
  return Number.isFinite(n) ? n : null;
};
const date = (v) => {
  if (v == null || v === "") return null;
  if (v instanceof Date) return v.toLocaleDateString("sv");
  if (typeof v === "number") return new Date(Date.UTC(1899, 11, 30) + v * 864e5).toISOString().slice(0, 10); // spreadsheet serial
  return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null;
};
const bool = (v) => (typeof v === "string" ? /^(true|yes|1)$/i.test(v.trim()) : Boolean(v));

export const TYPES = {
  title: text, name: text, channel: text, who: text, state: text, id: text,
  amount: number, mrr: number, subscribers: number, i: number, u: number,
  date, next: date, income: bool,
};

export function checkFields(fields) {
  for (const key of Object.keys(fields ?? {})) {
    if (!TYPES[key]) throw new Error(`Unknown field "${key}". Known: ${Object.keys(TYPES).join(", ")}`);
  }
  return fields;
}

/** `read(raw, column)` returns a plain value from one raw row. */
export function mapRow(raw, fields, read = (r, column) => r[column]) {
  const row = {};
  for (const [key, spec] of Object.entries(fields ?? Object.fromEntries(Object.keys(TYPES).map((k) => [k, k])))) {
    const object = typeof spec === "object" && spec !== null;
    if (object && "value" in spec) {
      row[key] = spec.value;
      continue;
    }
    const value = read(raw, object ? spec.field : spec);
    if (value === undefined && !fields) continue;
    row[key] = object && "equals" in spec ? text(value) === String(spec.equals) : TYPES[key](value);
  }
  return row;
}

/** Months in a billing interval: { day, week, month, year } times the count. */
export const months = (unit, count = 1) => ({ day: 12 / 365, week: 12 / 52, month: 1, year: 12 })[unit] * count;

/** Header row plus value rows into objects; blank rows are dropped. */
export const toObjects = ([header = [], ...rows]) => rows
  .filter((r) => r.some((v) => v !== "" && v != null))
  .map((r) => Object.fromEntries(header.map((h, n) => [String(h).trim(), r[n]])));

/** A source whose rows can feed any widget; revenue takes the last row's mrr and subscribers. */
export function tableSource(name, rows) {
  return {
    name,
    revenue: async () => {
      const last = [].concat(await rows("revenue")).at(-1) ?? {};
      return { mrr: last.mrr ?? 0, subscribers: last.subscribers ?? 0 };
    },
    pnl: () => rows("pnl"),
    leads: () => rows("leads"),
    tasks: () => rows("tasks"),
  };
}
