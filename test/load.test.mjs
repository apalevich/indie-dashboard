// Loading: failed sources keep their last data, widgets merge their sources, config errors are clear.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { checkConfig } from "../config.mjs";
import { loadAll, loadData, memo, merge, retry } from "../load.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dash-"));
const silence = console.error;
console.error = () => {};

// A failed source keeps its last good data.
const cache = path.join(dir, "cache.json");
await loadAll({ sales: async () => 42 }, cache);
const failed = await loadAll({ sales: async () => { throw new Error("down"); }, pnl: async () => { throw new Error("down"); } }, cache);
assert.equal(failed.sales.data, 42);
assert.ok(failed.sales.staleSince.startsWith("20"));
assert.deepEqual(failed.pnl, { data: null, staleSince: "never" });

// Merging: revenue adds up, rows join in config order, a never-loaded source is reported.
assert.deepEqual(merge("revenue", [{ name: "A", data: { mrr: 10, subscribers: 1 } }, { name: "B", data: { mrr: 5.5, subscribers: 2 } }]),
  { data: { mrr: 15.5, subscribers: 3 }, stale: [] });
assert.deepEqual(merge("pnl", [{ name: "A", data: [1] }, { name: "B", data: null, staleSince: "never" }, { name: "C", data: [2, 3], staleSince: "2026-12-01T00:00:00Z" }]),
  { data: [1, 2, 3], stale: [{ name: "B", since: "never" }, { name: "C", since: "2026-12-01T00:00:00Z" }] });
assert.deepEqual(merge("leads", []), { data: null, stale: [] });

// loadData: one source can feed two widgets; a widget without sources is empty.
let calls = 0;
const shared = memo(async () => { calls++; return { mrr: 7, subscribers: 1, rows: [{ title: "Sale" }] }; }, 60_000);
const pay = { name: "Pay", revenue: async () => (await shared()), pnl: async () => (await shared()).rows };
const data = await loadData(checkConfig({ revenue: [pay], pnl: [pay, { pnl: async () => [{ title: "Rent" }] }] }), dir);
assert.equal(calls, 1);
assert.equal(data.revenue.data.mrr, 7);
assert.deepEqual(data.pnl.data.map((r) => r.title), ["Sale", "Rent"]);
assert.deepEqual(data.tasks, { data: null, stale: [] });

// memo: a failure is not remembered.
let tries = 0;
const flaky = memo(async () => { if (++tries === 1) throw new Error("once"); return "ok"; }, 60_000);
await assert.rejects(flaky());
assert.equal(await flaky(), "ok");

// Config mistakes are caught at startup.
assert.throws(() => checkConfig({ revenue: { name: "Stripe" } }), /use a list/);
assert.throws(() => checkConfig({ tasks: [{ name: "Sheet", pnl: async () => [] }] }), /Sheet has no tasks\(\)/);
assert.throws(() => checkConfig({ bot: { tasks: { name: "Sheet", tasks: async () => [] } } }), /can't write tasks/);
assert.equal(checkConfig({ leads: [{ leads: async () => [] }] }).leads[0].name, "Custom");
assert.deepEqual([checkConfig({}).currency, checkConfig({}).goals], ["USD", []]);
assert.throws(() => checkConfig({ currency: "DOLLARS" }), RangeError);
assert.deepEqual(checkConfig({ goals: [{ mrr: 900 }, { mrr: 100 }] }).goals, [{ mrr: 100 }, { mrr: 900 }]);

// A network error is retried; an API error is not.
tries = 0;
assert.equal(await retry(async () => { if (++tries < 3) throw new TypeError("fetch failed"); return "sent"; }, 3, 1), "sent");
tries = 0;
await assert.rejects(retry(async () => { tries++; throw new Error("sendMessage: Bad Request"); }, 3, 1));
assert.equal(tries, 1);
console.error = silence;
