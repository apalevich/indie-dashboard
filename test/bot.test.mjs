// Bot commands: same grammar as before; they work on the bot's own list and on a tracker.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { builtinTasks } from "../sources/builtin.mjs";
import { HELP, parse, run } from "../tasks.mjs";

// Parsing.
assert.deepEqual(parse("Ship cohort page 9 7"), { type: "add", name: "Ship cohort page", i: 9, u: 7 });
assert.deepEqual(parse("  Call   Fedor "), { type: "add", name: "Call Fedor" });
assert.deepEqual(parse("Write 3 posts 0 10"), { type: "add", name: "Write 3 posts", i: 0, u: 10 });
assert.deepEqual(parse("Plan 2027 5"), { type: "add", name: "Plan 2027 5" });
assert.deepEqual(parse("Rent 11 2"), { type: "add", name: "Rent 11 2" }); // out of range: a plain name
assert.deepEqual(parse("/move 2 8,2"), { type: "move", ref: 2, i: 8, u: 2 });
assert.match(parse("/move 2 11 2").text, /numbers from 0 to 10/);
assert.deepEqual(parse("/name@MyBot 1 2 new pages"), { type: "name", ref: 1, name: "2 new pages" });
assert.match(parse("/name 1").text, /Use: \/name 1/);
assert.deepEqual(parse("/done 3"), { type: "done", ref: 3 });
assert.equal(parse("/start").text, HELP);
assert.equal(parse("").text, HELP);

// The bot's own list: numbers are the task ids, as before.
const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), "dash-bot-")), "tasks.json");
const own = builtinTasks({ file });
const state = {};
const say = (text) => run(own, state, parse(text));
assert.equal(await say("Ship cohort page 9 7"), "Added 1. Ship cohort page (I 9, U 7)");
assert.equal(await say("Call Fedor"), "Added 2. Call Fedor (I 5, U 5)\nNo scores given. Move it: /move 2 8 2");
assert.equal(await say("/move 2 8 2"), "2. Call Fedor (I 8, U 2)");
assert.equal(await say("/done 1"), "Done: Ship cohort page");
assert.equal(await say("/list"), "2. Call Fedor (I 8, U 2)");
assert.equal(await say("/done 9"), "No task 9. See /list");
assert.deepEqual(JSON.parse(fs.readFileSync(file, "utf8")), [{ id: 2, name: "Call Fedor", i: 8, u: 2 }]);
assert.equal(await run(own, {}, parse("/name 2 Call Fedor today")), "2. Call Fedor today (I 8, U 2)"); // after a restart, no /list needed

// A tracker: string ids, numbered as listed; a change in the tracker between /list and /done
// still completes the task the user saw.
let remote = [{ id: "x1", name: "Alpha", i: 10, u: 10 }, { id: "x2", name: "Beta", i: 5, u: 2 }];
const done = [];
const tracker = {
  tasks: async () => remote,
  addTask: async ({ name, i = 5, u = 2 }) => { const t = { id: `x${remote.length + 9}`, name, i, u }; remote = [...remote, t]; return t; },
  updateTask: async (id, change) => { const t = { ...remote.find((r) => r.id === id), ...change }; remote = remote.map((r) => (r.id === id ? t : r)); return t; },
  doneTask: async (id) => { done.push(id); const t = remote.find((r) => r.id === id); remote = remote.filter((r) => r.id !== id); return t; },
};
const seen = {};
assert.equal(await run(tracker, seen, parse("/list")), "1. Alpha (I 10, U 10)\n2. Beta (I 5, U 2)");
remote = [remote[1], remote[0]]; // reordered in the tracker meanwhile
assert.equal(await run(tracker, seen, parse("/done 2")), "Done: Beta");
assert.deepEqual(done, ["x2"]);
assert.equal(await run(tracker, seen, parse("Gamma")), "Added 2. Gamma (I 5, U 2)\nNo scores given. Move it: /move 2 8 2"); // 2 was freed
assert.equal(await run(tracker, seen, parse("/move 2 9 9")), "2. Gamma (I 9, U 9)");
assert.equal(await run(tracker, seen, parse("/done 5")), "No task 5. See /list");
await assert.rejects(run({ ...tracker, doneTask: async () => { throw new Error("HTTP 404"); } }, seen, parse("/done 1")), /404/);
