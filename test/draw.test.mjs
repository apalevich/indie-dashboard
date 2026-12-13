// Drawing: today's layouts stay pixel-for-pixel the same; any data shape draws without throwing.
process.env.TZ = "UTC"; // the fixtures were drawn in UTC
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { drawAll, money, placeTasks, totals, WIDE, wrap } from "../draw.mjs";
import { sample, sampleAt } from "../sample.mjs";

// Goals with and without a note, as in a config.
const GOALS = [
  { mrr: 500, name: "Ramen profitable" }, { mrr: 800, name: "New laptop", note: "$1,600" },
  { mrr: 1600, name: "Pays the rent" }, { mrr: 3200, name: "Half-time", note: "quit freelancing" },
  { mrr: 6400, name: "Full-time" }, { mrr: 12800, name: "First hire" },
];
const fixtures = path.join(import.meta.dirname, "fixtures");
const now = new Date("2026-12-09T02:21:00Z");
for (const [layout, L] of [["kindle", undefined], ["wide", WIDE]]) {
  const pages = drawAll(sampleAt(now), now, L, { goals: GOALS });
  const expected = fs.readdirSync(fixtures).filter((f) => f.startsWith(`${layout}-`)).map((f) => f.slice(layout.length + 1, -4));
  assert.deepEqual(Object.keys(pages).sort(), expected.sort());
  for (const name of expected) {
    const file = path.join(fixtures, `${layout}-${name}.svg`);
    // UPDATE_FIXTURES=1 npm test after a deliberate design change; look at the PNGs before committing.
    if (process.env.UPDATE_FIXTURES) fs.writeFileSync(file, pages[name]);
    assert.equal(pages[name], fs.readFileSync(file, "utf8"), `${layout}-${name}`);
  }
}

// Money in other currencies; totals.
assert.equal(money("EUR").whole(12800.4), "€12,800");
assert.equal(money().whole(-5.4), "-$5");
assert.equal(money().exact(22.5), "$22.50");
assert.equal(money().exact(500), "$500");
assert.deepEqual(totals([{ income: true, amount: 5 }, { income: false, amount: 2 }, { income: false, amount: null }]), { income: 5, losses: 2, net: 3 });

// Nothing configured, nothing loaded, odd values: still draws.
const none = { data: null, stale: [] };
const never = { data: null, stale: [{ name: "Stripe", since: "never" }] };
const empty = drawAll({ revenue: never, pnl: never, leads: none, tasks: none });
assert.match(empty["progress-1"], /Stripe: no data yet/);
assert.match(empty["pnl-1"], />\?</); // totals unknown
assert.doesNotThrow(() => drawAll({ ...sample, tasks: { data: [{ id: "x", name: "Off the chart", i: 15, u: -3 }, { id: "y", name: "No scores" }], stale: [] } }));
assert.doesNotMatch(drawAll(sample)["progress-1"], / to /); // no goals, no "to next goal" line

// Every task name is visible and none overlap.
const labels = placeTasks(sample.tasks.data);
assert.ok(labels.every((l) => l.name));
for (const [n, { box: a }] of labels.entries()) {
  for (const { box: b } of labels.slice(n + 1)) {
    assert.ok(a.x >= b.x + b.w || b.x >= a.x + a.w || a.y >= b.y + b.h || b.y >= a.y + a.h);
  }
}
assert.deepEqual(wrap("aa bb cccccc", 5, 9), ["aa bb", "ccccc", "c"]);
assert.deepEqual(wrap("aa bb cc dd", 5, 1), ["aa b…"]);

// The wide phone layout keeps everything inside its 1150 px height, with readable labels.
for (const [name, svg] of Object.entries(drawAll(sample, new Date(), WIDE, { goals: GOALS }))) {
  for (const [, y, h = 0] of svg.matchAll(/ (?:y|cy)="([\d.]+)"(?: width="[\d.]+" height="([\d.]+)")?/g)) {
    assert.ok(Number(y) + Number(h) <= WIDE.h, `${name}: y ${y} + ${h}`);
  }
}
assert.ok(placeTasks(sample.tasks.data, { x: 860, y: 230, w: 1540, h: WIDE.h - 360 }).every((l) => l.name));
