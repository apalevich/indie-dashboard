// Field mapping from any table-like source into the widget shapes.
import assert from "node:assert/strict";
import { checkFields, mapRow, months } from "../rows.mjs";
import { notionValue } from "../sources/notion.mjs";

const pnl = { title: "Item", amount: "Sum", date: "When", income: { field: "Kind", equals: "Income" } };
assert.deepEqual(mapRow({ Item: "Domain", Sum: "$1,200.50", When: "2026-12-09T10:00:00+07:00", Kind: "Income" }, pnl),
  { title: "Domain", amount: 1200.5, date: "2026-12-09", income: true });
assert.deepEqual(mapRow({ Item: null, Sum: "", When: "soon", Kind: "Loss" }, pnl), { title: "", amount: null, date: null, income: false });
assert.equal(mapRow({ d: 46365 }, { date: "d" }).date, "2026-12-09"); // spreadsheet serial number
assert.equal(mapRow({ d: new Date(2026, 11, 9) }, { date: "d" }).date, "2026-12-09"); // Postgres date
assert.deepEqual(mapRow({ x: 1 }, { income: { value: false } }), { income: false });
assert.deepEqual(mapRow({ i: "8", u: 2, done: "yes", name: "Ship" }, undefined), { name: "Ship", i: 8, u: 2 }); // no fields: same names
assert.equal(mapRow({ paid: "TRUE" }, { income: "paid" }).income, true);
assert.throws(() => checkFields({ amout: "Amount" }), /Unknown field "amout"/);
assert.equal(months("year"), 12);
assert.equal(months("week", 2), 24 / 52);

// Notion property values.
const prop = (type, value) => ({ type, [type]: value });
assert.equal(notionValue(prop("title", [{ plain_text: "A" }, { plain_text: "B" }])), "AB");
assert.equal(notionValue(prop("select", { name: "Income" })), "Income");
assert.equal(notionValue(prop("select", null)), null);
assert.equal(notionValue(prop("status", { name: "Done" })), "Done");
assert.equal(notionValue(prop("date", { start: "2026-12-09" })), "2026-12-09");
assert.equal(notionValue(prop("number", 5)), 5);
assert.equal(notionValue(prop("checkbox", false)), false);
assert.equal(notionValue(prop("formula", { type: "number", number: 3 })), 3);
assert.equal(notionValue(prop("multi_select", [{ name: "a" }, { name: "b" }])), "a, b");
assert.equal(notionValue(undefined), undefined);
