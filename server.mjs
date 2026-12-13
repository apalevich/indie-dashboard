// node server.mjs: the web page, the PNG endpoint and (with TELEGRAM_BOT_TOKEN) the Telegram bot.
import dns from "node:dns";
import path from "node:path";
import { startBot } from "./bot.mjs";
import { loadConfig } from "./config.mjs";
import { loadData, memo } from "./load.mjs";
import { bearer, checkInitData, checkToken, startWeb } from "./web.mjs";

dns.setDefaultResultOrder("ipv4first"); // many small VPSs have no IPv6 route
const dir = import.meta.dirname;
const config = await loadConfig(dir);
const env = process.env;
const owner = env.TELEGRAM_CHAT_ID;

// Several pages or devices asking at once share one load; Refresh after 15 s fetches again.
const load = memo(() => loadData(config, dir), 15_000);
const port = Number(env.PORT ?? env.MINIAPP_PORT ?? 4010);
startWeb({
  port,
  host: env.HOST ?? "127.0.0.1",
  config,
  load,
  auth: (req, body) => checkInitData(body, env.TELEGRAM_BOT_TOKEN, owner) || checkToken(bearer(req), env.DASHBOARD_TOKEN),
  pngAuth: env.PNG_TOKEN ? (req, url) => checkToken(bearer(req) ?? url.searchParams.get("key"), env.PNG_TOKEN) : null,
});
console.log(`Dashboard on http://${env.HOST ?? "127.0.0.1"}:${port}/`);

if (env.TELEGRAM_BOT_TOKEN) {
  startBot({ token: env.TELEGRAM_BOT_TOKEN, owner, store: config.bot?.tasks, stateFile: path.join(dir, "bot-state.json"), menuUrl: env.MINIAPP_URL });
}
