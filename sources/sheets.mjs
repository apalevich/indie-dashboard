// Google Sheets: rows for any widget from a private sheet. Share the sheet (read only) with a
// service account's email; the first row of `range` is the header.
import crypto from "node:crypto";
import fs from "node:fs";
import { fromRoot, getJson } from "../load.mjs";
import { checkFields, mapRow, tableSource, toObjects } from "../rows.mjs";

const b64 = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");

/** A signed JWT that asks Google for a read-only Sheets token (RS256 with node:crypto, no Google SDK). */
export function serviceJwt({ client_email, private_key }, now = Math.floor(Date.now() / 1000)) {
  const body = `${b64({ alg: "RS256", typ: "JWT" })}.${b64({
    iss: client_email,
    scope: "https://www.googleapis.com/auth/spreadsheets.readonly",
    aud: "https://oauth2.googleapis.com/token",
    iat: now,
    exp: now + 3600,
  })}`;
  return `${body}.${crypto.sign("RSA-SHA256", Buffer.from(body), private_key).toString("base64url")}`;
}

/** `keyFile`: the service account's JSON key. `spreadsheet`: the ID from the sheet's URL. `range`: "P&L!A:D". */
export function sheets({ keyFile, spreadsheet, range, fields, name = "Google Sheets" } = {}) {
  checkFields(fields);
  let token, expires = 0;
  async function auth() {
    if (Date.now() < expires) return token;
    const key = JSON.parse(fs.readFileSync(fromRoot(keyFile), "utf8"));
    const body = await getJson("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: serviceJwt(key) }),
    });
    token = body.access_token;
    expires = Date.now() + (body.expires_in - 60) * 1000;
    return token;
  }
  async function rows() {
    if (!keyFile || !spreadsheet || !range) throw new Error("keyFile, spreadsheet and range are required");
    // Unformatted numbers, and dates as serial numbers, whatever the sheet's display format.
    const query = new URLSearchParams({ valueRenderOption: "UNFORMATTED_VALUE", dateTimeRenderOption: "SERIAL_NUMBER" });
    const body = await getJson(`https://sheets.googleapis.com/v4/spreadsheets/${spreadsheet}/values/${encodeURIComponent(range)}?${query}`, {
      headers: { Authorization: `Bearer ${await auth()}` },
    });
    return toObjects(body.values ?? []).map((r) => mapRow(r, fields));
  }
  return tableSource(name, rows);
}
