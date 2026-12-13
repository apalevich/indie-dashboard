// Reads .env and dashboard.config.mjs (or DASHBOARD_CONFIG) and checks every source can do its job.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { WIDGETS } from "./load.mjs";

export const TASK_WRITES = ["tasks", "addTask", "updateTask", "doneTask"];

export function checkConfig(config) {
  for (const widget of WIDGETS) {
    const sources = config[widget] ?? [];
    if (!Array.isArray(sources)) throw new Error(`${widget}: use a list of sources, e.g. ${widget}: [source]`);
    for (const source of sources) {
      if (typeof source?.[widget] !== "function") throw new Error(`${widget}: ${source?.name ?? "this source"} has no ${widget}()`);
      source.name ??= "Custom";
    }
  }
  const store = config.bot?.tasks;
  if (store && !TASK_WRITES.every((m) => typeof store[m] === "function")) {
    throw new Error(`bot.tasks: ${store.name ?? "this source"} can't write tasks. Use builtinTasks(), todoist() or linear().`);
  }
  const { currency = "USD", goals = [] } = config;
  new Intl.NumberFormat("en", { style: "currency", currency }); // throws on an unknown currency code
  return { ...config, currency, goals: [...goals].sort((a, b) => a.mrr - b.mrr) };
}

export async function loadConfig(dir = import.meta.dirname, { example = false } = {}) {
  const env = path.join(dir, ".env");
  if (fs.existsSync(env)) process.loadEnvFile(env); // before the config import, which reads process.env
  let file = process.env.DASHBOARD_CONFIG ?? path.join(dir, "dashboard.config.mjs");
  if (example && !fs.existsSync(file)) file = path.join(dir, "dashboard.config.example.mjs");
  return checkConfig((await import(pathToFileURL(path.resolve(file)).href)).default);
}
