// Web page and PNG endpoint: only the owner's Telegram account or the right token gets data.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { once } from "node:events";
import { sample } from "../sample.mjs";
import { bearer, checkInitData, checkToken, startWeb } from "../web.mjs";

const sign = (fields, token = "123:abc") => {
  const p = new URLSearchParams(fields);
  const text = [...p].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  p.set("hash", crypto.createHmac("sha256", secret).update(text).digest("hex"));
  return p.toString();
};
const now = 1_800_000_000;
const fields = { auth_date: String(now - 60), query_id: "q", user: JSON.stringify({ id: 697, first_name: "A" }) };
assert.equal(checkInitData(sign(fields), "123:abc", "697", now), true);
assert.equal(checkInitData(sign(fields), "123:abc", "698", now), false);
assert.equal(checkInitData(sign(fields, "999:zzz"), "123:abc", "697", now), false);
assert.equal(checkInitData(sign(fields).replace("query_id=q", "query_id=x"), "123:abc", "697", now), false);
assert.equal(checkInitData(sign({ ...fields, auth_date: String(now - 1800) }), "123:abc", "697", now), true);
assert.equal(checkInitData(sign({ ...fields, auth_date: String(now - 2 * 3600) }), "123:abc", "697", now), false);
assert.equal(checkInitData("", "123:abc", "697", now), false);
assert.equal(checkInitData(sign(fields), "123:abc", "", now), false);

assert.equal(checkToken("s3cret", "s3cret"), true);
assert.equal(checkToken("s3cret!", "s3cret"), false);
assert.equal(checkToken(undefined, undefined), false); // no token set: nobody gets in
assert.equal(checkToken("", ""), false);
assert.equal(bearer({ headers: { authorization: "Bearer abc" } }), "abc");

// The server end to end, on a free port.
const server = startWeb({
  port: 0,
  config: { goals: [], currency: "USD" },
  load: async () => sample,
  auth: (req) => checkToken(bearer(req), "page-token"),
  pngAuth: (req, url) => checkToken(bearer(req) ?? url.searchParams.get("key"), "png-token"),
});
await once(server, "listening");
const base = `http://127.0.0.1:${server.address().port}`;
const pngWidth = (buf) => buf.readUInt32BE(16); // IHDR width
try {
  const page = await fetch(`${base}/`);
  assert.match(await page.text(), /Dashboard token/);
  assert.equal(page.headers.get("cache-control"), "no-store"); // a new version shows on the next open
  // Fonts never change: cached, so a slow link only pays for them once.
  assert.match((await fetch(`${base}/fonts/JetBrainsMono-Bold.ttf`)).headers.get("cache-control"), /max-age=31536000/);
  assert.equal((await fetch(`${base}/pages`, { method: "POST" })).status, 401);
  assert.equal((await fetch(`${base}/pages`, { method: "POST", headers: { Authorization: "Bearer nope" } })).status, 401);
  const pages = await (await fetch(`${base}/pages`, { method: "POST", headers: { Authorization: "Bearer page-token" } })).json();
  assert.ok(pages.kindle["progress-1"].startsWith("<svg") && pages.wide["crm-1"]);
  assert.equal((await fetch(`${base}/png/pnl-1.png`)).status, 401);
  assert.equal((await fetch(`${base}/png/pnl-1.png`, { headers: { Authorization: "Bearer page-token" } })).status, 401, "page token can't read PNGs");
  const full = await fetch(`${base}/png/pnl-1.png`, { headers: { Authorization: "Bearer png-token" } });
  assert.equal(full.headers.get("content-type"), "image/png");
  assert.equal(pngWidth(Buffer.from(await full.arrayBuffer())), 2480);
  const small = Buffer.from(await (await fetch(`${base}/png/crm-1.png?key=png-token&width=800`)).arrayBuffer());
  assert.equal(pngWidth(small), 800);
  assert.equal((await fetch(`${base}/png/crm-9.png?key=png-token`)).status, 404);
} finally {
  server.close();
}

// Without a PNG token the endpoint does not exist.
const off = startWeb({ port: 0, config: {}, load: async () => sample, auth: () => false, pngAuth: null });
await once(off, "listening");
assert.equal((await fetch(`http://127.0.0.1:${off.address().port}/png/pnl-1.png?key=x`)).status, 404);
off.close();
