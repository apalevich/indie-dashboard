// Every adapter against canned API answers (fetch is stubbed; nothing leaves the machine).
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { airtable, csv, json, linear, notion, sheets, stripe, todoist } from "../sources/index.mjs";
import { parseCsv } from "../sources/file.mjs";
import { dueFor, importanceOf, priorityFor, urgencyOf } from "../sources/scale.mjs";
import { serviceJwt } from "../sources/sheets.mjs";
import { stripeMrr, stripePayments } from "../sources/stripe.mjs";
import { todoistChange } from "../sources/todoist.mjs";
import { linearChange } from "../sources/linear.mjs";

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "dash-src-"));
const calls = [];
/** routes: [[RegExp on "METHOD url", (request) => body]], first match answers. */
function stub(routes) {
  calls.length = 0;
  globalThis.fetch = async (url, options = {}) => {
    const key = `${options.method ?? "GET"} ${url}`;
    calls.push({ key, headers: options.headers ?? {}, body: options.body });
    const route = routes.find(([re]) => re.test(key));
    if (!route) return new Response("nope", { status: 404 });
    const raw = options.body && String(options.body);
    const body = route[1]({ url: new URL(url), body: raw?.startsWith("{") ? JSON.parse(raw) : raw });
    return body === null ? new Response(null, { status: 204 }) : Response.json(body);
  };
}

// --- Stripe: MRR the way Stripe counts it.
const sub = (status, items, more) => ({ status, currency: "usd", items: { data: items }, ...more });
const item = (unit_amount, interval = "month", interval_count = 1, quantity = 1) => ({ quantity, price: { unit_amount, recurring: { interval, interval_count } } });
const subs = [
  sub("active", [item(1100)]),
  sub("past_due", [item(2999)]),
  sub("active", [item(12000, "year")]), // 1000 a month
  sub("active", [item(1000, "month", 1, 3)]), // quantity 3
  sub("active", [item(2000)], { discount: { coupon: { duration: "forever", percent_off: 50 } } }),
  sub("active", [item(2000)], { discount: { coupon: { duration: "once", percent_off: 50 } } }), // not taken off
  sub("trialing", [item(5000)]),
  sub("active", [item(5000)], { currency: "eur" }),
  sub("active", [{ quantity: 1, price: { unit_amount: null, recurring: { interval: "month", interval_count: 1 } } }]),
];
const mrr = stripeMrr(subs, "usd");
assert.equal(Math.round(mrr.minor), 1100 + 2999 + 1000 + 3000 + 1000 + 2000);
assert.equal(mrr.subscribers, 7); // the metered one still counts as a subscriber
assert.deepEqual(mrr.skipped.sort(), ["eur", "tiered or metered prices"]);

const charge = (id, more) => ({ id, paid: true, status: "succeeded", currency: "usd", amount: 1200, amount_refunded: 0, created: 1764547200, billing_details: { name: "Ann" }, invoice: null, ...more });
assert.deepEqual(stripePayments([
  charge("1", { invoice: { billing_reason: "subscription_create", tax: 200 } }),
  charge("2", { invoice: { billing_reason: "subscription_cycle", tax: 0 }, amount_refunded: 200 }),
  charge("3"),
  charge("4", { amount_refunded: 1200 }), // fully refunded
  charge("5", { status: "failed", paid: false }),
  charge("6", { currency: "eur" }),
], "usd").map((r) => [r.title, r.amount]), [["New subscriber: Ann", 10], ["Renewal: Ann", 10], ["One-time: Ann", 12]]);

stub([
  [/subscriptions\?.*status=active(?!.*starting_after)/, () => ({ data: [{ id: "s1", ...sub("active", [item(1000)]) }], has_more: true })],
  [/subscriptions\?.*status=active.*starting_after=s1/, () => ({ data: [{ id: "s2", ...sub("active", [item(500)]) }], has_more: false })],
  [/subscriptions\?.*status=past_due/, () => ({ data: [], has_more: false })],
  [/charges\?/, () => ({ data: [charge("c1")], has_more: false })],
]);
const pay = stripe({ key: "rk_test_x" });
assert.deepEqual(await pay.revenue(), { mrr: 15, subscribers: 2 });
assert.equal((await pay.pnl()).length, 1);
assert.equal(calls.length, 4, "revenue and pnl share one fetch");
assert.equal(calls[0].headers["Stripe-Version"], "2024-06-20");
assert.match(calls.find((c) => c.key.includes("charges")).key, /expand%5B%5D=data\.invoice/);

// --- Notion: paginated query, properties mapped.
const page = (title, amount) => ({ properties: { Title: { type: "title", title: [{ plain_text: title }] }, Amount: { type: "number", number: amount }, Type: { type: "select", select: { name: "Loss" } } } });
stub([[/POST https:\/\/api\.notion\.com\/v1\/data_sources\/ds1\/query/, ({ body }) =>
  body.start_cursor ? { results: [page("B", 2)], has_more: false } : { results: [page("A", 1)], has_more: true, next_cursor: "c2" }]]);
const n = notion({ token: "t", dataSource: "ds1", fields: { title: "Title", amount: "Amount", income: { field: "Type", equals: "Income" } } });
assert.deepEqual(await n.pnl(), [{ title: "A", amount: 1, income: false }, { title: "B", amount: 2, income: false }]);
assert.throws(() => notion({ fields: { titel: "Title" } }), /Unknown field/);

// --- Airtable: offset pagination, view passed.
stub([[/api\.airtable\.com\/v0\/app1\/Follow-ups/, ({ url }) => url.searchParams.get("offset")
  ? { records: [{ fields: { Name: "Bo", Next: "2026-12-20" } }] }
  : { records: [{ fields: { Name: "Al" } }], offset: "o2" }]]);
const air = airtable({ token: "t", base: "app1", table: "Follow-ups", view: "Open", fields: { name: "Name", next: "Next" } });
assert.deepEqual(await air.leads(), [{ name: "Al", next: null }, { name: "Bo", next: "2026-12-20" }]);
assert.match(calls[0].key, /view=Open/);

// --- Google Sheets: the JWT verifies with the account's public key; rows from the header.
const { privateKey, publicKey } = crypto.generateKeyPairSync("rsa", { modulusLength: 2048 });
const key = { client_email: "bot@x.iam.gserviceaccount.com", private_key: privateKey.export({ type: "pkcs8", format: "pem" }) };
const jwt = serviceJwt(key, 1_800_000_000);
const [h, c, sig] = jwt.split(".");
assert.ok(crypto.verify("RSA-SHA256", Buffer.from(`${h}.${c}`), publicKey, Buffer.from(sig, "base64url")));
assert.deepEqual(JSON.parse(Buffer.from(c, "base64url")), { iss: key.client_email, scope: "https://www.googleapis.com/auth/spreadsheets.readonly", aud: "https://oauth2.googleapis.com/token", iat: 1_800_000_000, exp: 1_800_003_600 });
const keyFile = path.join(dir, "key.json");
fs.writeFileSync(keyFile, JSON.stringify(key));
stub([
  [/POST https:\/\/oauth2\.googleapis\.com\/token/, () => ({ access_token: "ya29", expires_in: 3600 })],
  [/sheets\.googleapis\.com\/v4\/spreadsheets\/sh1\/values\/P%26L!A%3AD\?/, () => ({ values: [["Title", "Amount", "Date"], ["Rent", 500, 46365], [], ["Ads", "40"]] })],
]);
const sheet = sheets({ keyFile, spreadsheet: "sh1", range: "P&L!A:D", fields: { title: "Title", amount: "Amount", date: "Date", income: { value: false } } });
assert.deepEqual(await sheet.pnl(), [{ title: "Rent", amount: 500, date: "2026-12-09", income: false }, { title: "Ads", amount: 40, date: null, income: false }]);
await sheet.pnl();
assert.equal(calls.filter((x) => x.key.includes("oauth2")).length, 1, "token reused");
assert.equal(calls.at(-1).headers.Authorization, "Bearer ya29");

// --- CSV and JSON files.
assert.deepEqual(parseCsv('﻿a,b\r\n"x, ""y""",2\n"multi\nline",3\n'), [["a", "b"], ['x, "y"', "2"], ["multi\nline", "3"], [""]]);
fs.writeFileSync(path.join(dir, "leads.csv"), "name,next,state\nAl,2026-12-20,Called\n\n");
assert.deepEqual(await csv({ file: path.join(dir, "leads.csv") }).leads(), [{ name: "Al", next: "2026-12-20", state: "Called" }]);
fs.writeFileSync(path.join(dir, "all.json"), JSON.stringify({ revenue: { mrr: "120", subscribers: 6 }, tasks: [{ id: 1, name: "Ship", i: 9, u: "8" }] }));
const all = json({ file: path.join(dir, "all.json") });
assert.deepEqual(await all.revenue(), { mrr: 120, subscribers: 6 });
assert.deepEqual(await all.tasks(), [{ id: "1", name: "Ship", i: 9, u: 8 }]);
await assert.rejects(all.pnl(), /no "pnl" in the JSON/);
stub([[/GET https:\/\/example\.com\/mrr\.json/, () => [{ mrr: 50, subscribers: 2 }, { mrr: 70, subscribers: 3 }]]]);
assert.deepEqual(await json({ url: "https://example.com/mrr.json", headers: { Authorization: "Bearer x" } }).revenue(), { mrr: 70, subscribers: 3 });
assert.equal(calls[0].headers.Authorization, "Bearer x");

// --- Importance and urgency for trackers.
const day = "2026-12-09";
assert.deepEqual([undefined, "2026-12-01", day, "2026-12-10", "2026-12-12", "2026-12-16", "2026-12-23", "2027-01-08", "2027-06-01"].map((d) => urgencyOf(d, day)), [2, 10, 10, 9, 8, 6, 4, 3, 1]);
for (const u of [10, 9, 8, 6, 4, 3, 2, 1]) assert.equal(urgencyOf(dueFor(u, day), day), u, `urgency ${u} round trip`);
assert.equal(dueFor(2, day), null);
assert.equal(dueFor(5, day), "2026-12-16");
const pairs = [[4, 10], [3, 8], [2, 6], [1, 5]];
assert.deepEqual([4, 3, 2, 1, 7].map((p) => importanceOf(pairs, p)), [10, 8, 6, 5, 5]);
assert.deepEqual([10, 9, 8, 7, 6, 5, 0].map((i) => priorityFor(pairs, i)), [4, 4, 3, 3, 2, 1, 1]);
assert.deepEqual(todoistChange({ name: "Ship" }, day), { content: "Ship" }); // unscored: Todoist defaults
assert.deepEqual(todoistChange({ i: 9, u: 2 }, day), { priority: 4, due_string: "no date" });
assert.deepEqual(todoistChange({ u: 10 }, day), { due_date: day });
assert.deepEqual(linearChange({ name: "Fix", i: 0, u: 9 }, day), { title: "Fix", priority: 4, dueDate: "2026-12-10" });
assert.deepEqual(linearChange({ u: 2 }, day), { dueDate: null });

// --- Todoist: filter, cursor pagination, write calls.
stub([
  [/GET https:\/\/api\.todoist\.com\/api\/v1\/tasks\/filter\?/, ({ url }) => url.searchParams.get("cursor")
    ? { results: [{ id: "b", content: "Two", priority: 1, due: null }], next_cursor: null }
    : { results: [{ id: "a", content: "One", priority: 4, due: { date: "2020-01-01" } }], next_cursor: "n2" }],
  [/POST https:\/\/api\.todoist\.com\/api\/v1\/tasks$/, ({ body }) => ({ id: "c", content: body.content, priority: body.priority ?? 1, due: null })],
  [/POST .*\/tasks\/a\/close$/, () => null],
  [/GET .*\/tasks\/a$/, () => ({ id: "a", content: "One", priority: 4, due: null })],
  [/POST .*\/tasks\/a$/, ({ body }) => ({ id: "a", content: body.content ?? "One", priority: body.priority ?? 4, due: null })],
]);
const todo = todoist({ token: "t", filter: "today | overdue" });
assert.deepEqual(await todo.tasks(), [{ id: "a", name: "One", i: 10, u: 10 }, { id: "b", name: "Two", i: 5, u: 2 }]);
assert.equal(new URL(calls[0].key.split(" ")[1]).searchParams.get("query"), "today | overdue");
assert.equal(calls[0].headers.Authorization, "Bearer t");
assert.deepEqual(await todo.addTask({ name: "New", i: 8, u: 2 }), { id: "c", name: "New", i: 8, u: 2 });
assert.equal((await todo.updateTask("a", { name: "Renamed" })).name, "Renamed");
assert.equal((await todo.doneTask("a")).name, "One");
assert.ok(calls.some((x) => x.key.endsWith("/tasks/a/close")));

// --- Linear: assigned open issues, create in the team, complete via its done state.
const gql = [];
globalThis.fetch = async (url, options) => {
  const { query, variables } = JSON.parse(options.body);
  gql.push({ query, variables, auth: options.headers.Authorization });
  const issue = { id: "i1", title: "Fix", priority: 2, dueDate: null };
  if (query.includes("issues(")) return Response.json({ data: { issues: { nodes: [issue], pageInfo: { hasNextPage: false } } } });
  if (query.includes("viewer")) return Response.json({ data: { viewer: { id: "me" }, teams: { nodes: [{ id: "team1" }] } } });
  if (query.includes("issueCreate")) return Response.json({ data: { issueCreate: { issue: { ...issue, id: "i2", title: variables.input.title } } } });
  if (query.includes("states(")) return Response.json({ data: { issue: { team: { states: { nodes: [{ id: "done1" }] } } } } });
  if (query.includes("issueUpdate")) return Response.json({ data: { issueUpdate: { issue } } });
  return Response.json({ errors: [{ message: "unexpected" }] });
};
const lin = linear({ key: "lin_api_x", team: "ENG" });
assert.deepEqual(await lin.tasks(), [{ id: "i1", name: "Fix", i: 8, u: 2 }]);
assert.equal(gql[0].auth, "lin_api_x"); // personal keys go without "Bearer"
assert.match(gql[0].query, /isMe/);
assert.equal((await lin.addTask({ name: "New" })).name, "New");
assert.deepEqual(gql.find((x) => x.query.includes("issueCreate")).variables.input, { assigneeId: "me", teamId: "team1", title: "New" });
await lin.doneTask("i1");
assert.deepEqual(gql.at(-1).variables, { id: "i1", input: { stateId: "done1" } });
await assert.rejects(linear({ key: "k" }).addTask({ name: "x" }), /set team/);
