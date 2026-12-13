// CSV or JSON from a local file or a URL: the way to plug in anything else
// (your own script, n8n, Zapier, Make, a published Google Sheet).
import fs from "node:fs";
import { fromRoot, memo } from "../load.mjs";
import { checkFields, mapRow, tableSource, toObjects } from "../rows.mjs";

/** RFC 4180 CSV: quoted fields, "" escapes, newlines inside quotes. shortcut: comma only; add `separator` for ";" files. */
export function parseCsv(text) {
  const rows = [[]];
  let field = "", quoted = false;
  text = text.replace(/^﻿/, "");
  for (let n = 0; n < text.length; n++) {
    const c = text[n];
    if (quoted) {
      if (c === '"' && text[n + 1] === '"') field += text[++n];
      else if (c === '"') quoted = false;
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      rows.at(-1).push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[n + 1] === "\n") n++;
      rows.at(-1).push(field);
      field = "";
      rows.push([]);
    } else field += c;
  }
  rows.at(-1).push(field);
  return rows;
}

function reader({ file, url, headers }) {
  if (!file && !url) throw new Error("give a file or a url");
  return memo(async () => {
    if (file) return fs.readFileSync(fromRoot(file), "utf8");
    const res = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
    if (!res.ok) throw new Error(`${new URL(url).host}: HTTP ${res.status}`);
    return res.text();
  }, 60_000);
}

/** One table, header in the first row. */
export function csv({ file, url, headers, fields, name = "CSV" } = {}) {
  checkFields(fields);
  const read = reader({ file, url, headers });
  return tableSource(name, async () => toObjects(parseCsv(await read())).map((r) => mapRow(r, fields)));
}

/**
 * Either an array of rows, or one object for every widget:
 * { "revenue": { "mrr": 120, "subscribers": 6 }, "pnl": [...], "leads": [...], "tasks": [...] }
 */
export function json({ file, url, headers, fields, name = "JSON" } = {}) {
  checkFields(fields);
  const read = reader({ file, url, headers });
  return tableSource(name, async (widget) => {
    const body = JSON.parse(await read());
    const part = Array.isArray(body) ? body : body[widget];
    if (part == null) throw new Error(`no "${widget}" in the JSON`);
    return [].concat(part).map((r) => mapRow(r, fields));
  });
}
