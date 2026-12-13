// Loading: runs every configured source, keeps the last good data of a failed one, merges per widget.
import fs from "node:fs";
import path from "node:path";

export const WIDGETS = ["revenue", "pnl", "leads", "tasks"];

/** A path from the config, relative to the dashboard folder (not to where node was started). */
export const fromRoot = (file) => path.resolve(import.meta.dirname, String(file));

export async function getJson(url, options) {
  const res = await fetch(url, { ...options, signal: AbortSignal.timeout(15_000) });
  if (!res.ok) {
    const detail = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 200);
    throw new Error(`${new URL(url).host}${new URL(url).pathname}: HTTP ${res.status} ${detail}`.trim());
  }
  return res.status === 204 ? null : res.json();
}

export function writeJson(file, value) {
  const tmp = `${file}.${process.pid}.${Math.random().toString(36).slice(2)}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, file);
}

export function readJson(file, fallback) {
  try {
    return JSON.parse(fs.readFileSync(file, "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return fallback;
    throw error; // a damaged file must not be replaced by an empty one
  }
}

/** Shares fn's result for `ms`: a source used by two widgets fetches once, parallel calls share one request. */
export function memo(fn, ms) {
  let at = 0, pending;
  return () => {
    if (!pending || Date.now() - at > ms) {
      at = Date.now();
      const p = (pending = fn());
      p.catch(() => { if (pending === p) pending = undefined; });
    }
    return pending;
  };
}

/** Runs every job; a failed one keeps its last good data and gets `staleSince`. */
export async function loadAll(jobs, cacheFile) {
  const cache = readJson(cacheFile, {});
  const result = {};
  await Promise.all(Object.entries(jobs).map(async ([key, load]) => {
    try {
      cache[key] = { at: new Date().toISOString(), data: await load() };
      result[key] = { data: cache[key].data };
    } catch (error) {
      console.error(`${key}: ${error.message}`);
      result[key] = { data: cache[key]?.data ?? null, staleSince: cache[key]?.at ?? "never" };
    }
  }));
  writeJson(cacheFile, cache);
  return result;
}

/** Merges one widget's sources: revenue adds up, rows are joined in config order. */
export function merge(widget, parts) {
  const ok = parts.filter((p) => p.data != null);
  const sum = (key) => ok.reduce((n, p) => n + (Number(p.data[key]) || 0), 0);
  return {
    data: !ok.length ? null : widget === "revenue" ? { mrr: sum("mrr"), subscribers: sum("subscribers") } : ok.flatMap((p) => p.data),
    stale: parts.filter((p) => p.staleSince).map((p) => ({ name: p.name, since: p.staleSince })),
  };
}

/** Everything the dashboard draws: { revenue, pnl, leads, tasks }, each { data, stale }. */
export async function loadData(config, dir) {
  const parts = WIDGETS.map((widget) => (config[widget] ?? []).map((source, n) => [`${widget}.${n}.${source.name}`, source, widget]));
  const results = await loadAll(Object.fromEntries(parts.flat().map(([key, source, widget]) => [key, () => source[widget]()])),
    path.join(dir, "cache.json"));
  return Object.fromEntries(WIDGETS.map((widget, w) =>
    [widget, merge(widget, parts[w].map(([key, source]) => ({ name: source.name, ...results[key] })))]));
}

/** Runs fn again after a network error ("fetch failed" is a TypeError); other errors pass through. */
export async function retry(fn, tries = 3, waitMs = 2000) {
  for (let n = 1; ; n++) {
    try {
      return await fn();
    } catch (error) {
      if (!(error instanceof TypeError) || n >= tries) throw error;
      await new Promise((resolve) => setTimeout(resolve, waitMs));
    }
  }
}
