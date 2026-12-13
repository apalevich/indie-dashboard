import assert from "node:assert/strict";
import { mrrCents, paying, payments } from "../sources/lemonsqueezy.mjs";

// MRR: a real mix, plus a cancelled subscription that must not count.
const sub = (price_id, status = "active", order_id = 1) => ({ attributes: { status, order_id, first_subscription_item: { price_id, quantity: 1 } } });
const price = (unit_price, renewal_interval_quantity, renewal_interval_unit = "month") => ({ unit_price, renewal_interval_unit, renewal_interval_quantity });
const prices = new Map([[1, price(1100, 1)], [2, price(2999, 1)], [3, price(6999, 3)], [4, price(12000, 1, "year")]]);
const subs = [sub(1), sub(1), sub(2), sub(2, "past_due"), sub(3), sub(2, "cancelled")];
assert.equal(Math.round(mrrCents(paying(subs), prices)), 10531);
assert.equal(mrrCents([sub(4)], prices), 1000);

// Payments: a first payment is counted once, refunds and tax come off, `since` drops older ones.
const paid = (id, more) => ({ id, attributes: { status: "paid", user_name: "A", total_usd: 1200, tax_usd: 200, refunded_amount_usd: 0, created_at: "2026-11-02T00:00:00Z", ...more } });
const rows = payments([sub(1, "active", 7)],
  [paid("1", { billing_reason: "initial" }), paid("2", { billing_reason: "renewal" }), paid("3", { status: "pending" }), paid("4", { status: "refunded", refunded_amount_usd: 1200 })],
  [paid("7"), paid("8"), paid("9", { created_at: "2024-07-22T00:00:00Z" })], "2025-04-01");
assert.deepEqual(rows.map((r) => [r.title, r.amount]), [["New subscriber: A", 10], ["Renewal: A", 10], ["One-time: A", 10]]);
