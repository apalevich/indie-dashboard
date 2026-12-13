// npm run doctor: asks every configured source once and prints what came back, for setup.
import { loadConfig } from "./config.mjs";
import { WIDGETS } from "./load.mjs";

const config = await loadConfig(import.meta.dirname, { example: true });
const short = (value) => JSON.stringify(value).slice(0, 160);
let failed = 0;
for (const widget of WIDGETS) {
  if (!config[widget]?.length) console.log(`${widget}: no sources`);
  for (const source of config[widget] ?? []) {
    try {
      const data = await source[widget]();
      console.log(`${widget} · ${source.name}: ${Array.isArray(data) ? `${data.length} rows${data.length ? `, first ${short(data[0])}` : ""}` : short(data)}`);
    } catch (error) {
      failed++;
      console.log(`${widget} · ${source.name}: FAILED ${error.message}`);
    }
  }
}
const env = process.env;
console.log(`bot tasks: ${config.bot?.tasks?.name ?? "none (the bot only opens the dashboard)"}`);
console.log(`web page: ${env.DASHBOARD_TOKEN ? "token set" : "no DASHBOARD_TOKEN, only Telegram can open it"}`);
console.log(`PNG endpoint: ${env.PNG_TOKEN ? "on" : "off"}`);
console.log(`Telegram: ${!env.TELEGRAM_BOT_TOKEN ? "off" : !env.TELEGRAM_CHAT_ID ? "token set, chat ID missing" : env.MINIAPP_URL ? "on" : "on, no MINIAPP_URL"}`);
process.exitCode = failed ? 1 : 0;
