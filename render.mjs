// node render.mjs [--sample] [--wide] [output folder]: writes every page as a PNG.
// --sample draws fake data with the example config, never your own goals: it makes the README pictures.
import fs from "node:fs";
import path from "node:path";
import { loadConfig } from "./config.mjs";
import { drawAll, KINDLE, WIDE } from "./draw.mjs";
import { loadData } from "./load.mjs";
import { toPng } from "./png.mjs";

const args = process.argv.slice(2);
const out = args.find((a) => !a.startsWith("--")) ?? path.join(import.meta.dirname, "out");
const sample = args.includes("--sample");

if (sample) process.env.DASHBOARD_CONFIG = path.join(import.meta.dirname, "dashboard.config.example.mjs");
const config = await loadConfig(import.meta.dirname);
const data = sample ? (await import("./sample.mjs")).sample : await loadData(config, import.meta.dirname);

fs.mkdirSync(out, { recursive: true });
for (const [name, svg] of Object.entries(drawAll(data, new Date(), args.includes("--wide") ? WIDE : KINDLE, config))) {
  fs.writeFileSync(path.join(out, `${name}.png`), toPng(svg));
}
