// Private Telegram bot: long polling, answers only the owner's chat. Task messages go to config.bot.tasks.
import { setTimeout as sleep } from "node:timers/promises";
import { readJson, retry, writeJson } from "./load.mjs";
import { parse, run } from "./tasks.mjs";

const log = (error) => console.error(new Date().toISOString(), error.message, error.cause?.code ?? "");

/** `store`: a task source with write methods, or undefined (then the bot only opens the dashboard). */
export async function startBot({ token, owner, store, stateFile, menuUrl }) {
  async function call(method, body) {
    const res = await retry(() => fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(65_000),
    }));
    const json = await res.json();
    if (!json.ok) throw new Error(`${method}: ${json.description}`);
    return json.result;
  }

  if (owner && menuUrl) {
    await call("setChatMenuButton", { chat_id: Number(owner), menu_button: { type: "web_app", text: "Dashboard", web_app: { url: menuUrl } } })
      .catch(log);
  } else if (owner) console.log("Set MINIAPP_URL to get a Dashboard button in the bot.");

  let offset = 0;
  for (;;) {
    try {
      const updates = await call("getUpdates", { offset, timeout: 50, allowed_updates: ["message"] });
      for (const { update_id, message } of updates) {
        offset = update_id + 1;
        if (!message) continue;
        if (String(message.chat.id) !== owner) {
          // Setup help: this is where you find your own chat ID.
          if (!owner) console.log(`Message from chat ${message.chat.id}`);
          continue;
        }
        let text = "Tasks are not set up here: add bot: { tasks: ... } to dashboard.config.mjs.";
        if (store) {
          const state = readJson(stateFile, {});
          text = await run(store, state, parse(message.text ?? "")).catch((error) => `Failed: ${error.message}`);
          writeJson(stateFile, state);
        }
        await call("sendMessage", { chat_id: owner, text });
      }
    } catch (error) {
      log(error);
      await sleep(5_000);
    }
  }
}
