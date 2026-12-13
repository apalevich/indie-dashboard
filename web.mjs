// The web page (also the Telegram mini app) and the PNG endpoint for e-ink frames.
import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { drawAll, KINDLE, WIDE } from "./draw.mjs";
import { toPng } from "./png.mjs";

const here = (file) => path.join(import.meta.dirname, file);
const MAX_AGE = 3600; // seconds; a leaked initData string stops working after an hour

/** Telegram's initData signature check (core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app). */
export function checkInitData(initData, token, owner, now = Date.now() / 1000) {
  if (!token || !owner) return false;
  const params = new URLSearchParams(initData);
  const hash = params.get("hash") ?? "";
  params.delete("hash");
  const text = [...params].map(([k, v]) => `${k}=${v}`).sort().join("\n");
  const secret = crypto.createHmac("sha256", "WebAppData").update(token).digest();
  const expected = crypto.createHmac("sha256", secret).update(text).digest("hex");
  if (hash.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(hash), Buffer.from(expected))) return false;
  if (!(now - Number(params.get("auth_date")) < MAX_AGE)) return false;
  try {
    return String(JSON.parse(params.get("user")).id) === String(owner);
  } catch {
    return false;
  }
}

/** Constant-time token check; an unset token never matches. */
export function checkToken(given, expected) {
  if (!given || !expected) return false;
  const digest = (s) => crypto.createHash("sha256").update(String(s)).digest();
  return crypto.timingSafeEqual(digest(given), digest(expected));
}

export const bearer = (req) => req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];

// The page is never cached, so an update shows on the next open; the fonts (545 KB) never change.
const FOREVER = "public, max-age=31536000, immutable";
const FILES = {
  "/": ["miniapp.html", "text/html; charset=utf-8", "no-store"],
  "/fonts/JetBrainsMono-Regular.ttf": ["fonts/JetBrainsMono-Regular.ttf", "font/ttf", FOREVER],
  "/fonts/JetBrainsMono-Bold.ttf": ["fonts/JetBrainsMono-Bold.ttf", "font/ttf", FOREVER],
};

/**
 * auth(req, body) -> boolean for the page's data; pngAuth(req, url) -> boolean, or null to turn PNGs off;
 * load() -> data for drawAll; config gives goals and currency.
 */
export function startWeb({ port, host = "127.0.0.1", auth, pngAuth, load, config }) {
  return http.createServer(async (req, res) => {
    const send = (status, type, body, cache = "no-store") => {
      res.writeHead(status, { "Content-Type": type, "Cache-Control": cache });
      res.end(body);
    };
    try {
      const url = new URL(req.url, "http://x");
      const file = req.method === "GET" && FILES[url.pathname];
      if (file) return send(200, file[1], fs.readFileSync(here(file[0])), file[2]);

      // GET /png/progress-1.png?layout=wide&width=800: one page as a picture.
      const png = req.method === "GET" && pngAuth && url.pathname.match(/^\/png\/([a-z]+-\d+)\.png$/);
      if (png) {
        if (!pngAuth(req, url)) return send(401, "text/plain", "Not allowed");
        const w = Number(url.searchParams.get("width"));
        const svg = drawAll(await load(), new Date(), url.searchParams.get("layout") === "wide" ? WIDE : KINDLE, config)[png[1]];
        return svg ? send(200, "image/png", toPng(svg, w ? Math.min(4000, Math.max(100, w)) : undefined)) : send(404, "text/plain", "No such page");
      }

      if (req.method !== "POST" || url.pathname !== "/pages") return send(404, "text/plain", "Not found");
      let body = "";
      for await (const chunk of req) {
        body += chunk;
        if (body.length > 10_000) return send(413, "text/plain", "Too large");
      }
      if (!auth(req, body)) return send(401, "text/plain", "Not allowed");
      const data = await load(), now = new Date();
      send(200, "application/json", JSON.stringify({ kindle: drawAll(data, now, KINDLE, config), wide: drawAll(data, now, WIDE, config) }));
    } catch (error) {
      console.error(`web: ${error.message}`);
      send(500, "text/plain", "Server error");
    }
  }).listen(port, host);
}
