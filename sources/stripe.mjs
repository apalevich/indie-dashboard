// Stripe: MRR and subscribers (revenue), payments (pnl). A restricted key with read access to
// Subscriptions, Charges and Invoices is enough.
import { getJson, memo } from "../load.mjs";
import { months } from "../rows.mjs";

// Pinned: later versions removed charge.invoice, invoice.tax and subscription.discount, used below.
const VERSION = "2024-06-20";
const ZERO_DECIMAL = new Set(["bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga", "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf"]);
export const unit = (currency) => (ZERO_DECIMAL.has(currency) ? 1 : 100);

/**
 * MRR in minor units of `currency`, the way Stripe counts it: active and past-due subscriptions,
 * monthly-normalized, with "forever" coupons taken off. Trials are not counted.
 * shortcut: other discounts and multiple stacked discounts are ignored; add them if someone needs it.
 */
export function stripeMrr(subscriptions, currency) {
  let minor = 0, subscribers = 0;
  const skipped = new Set();
  for (const s of subscriptions) {
    if (!["active", "past_due"].includes(s.status)) continue;
    if (s.currency !== currency) {
      skipped.add(s.currency);
      continue;
    }
    let value = 0, interval = 1;
    for (const item of s.items.data) {
      const p = item.price;
      const amount = p.unit_amount ?? (p.unit_amount_decimal == null ? null : Number(p.unit_amount_decimal));
      if (!p.recurring || amount == null) {
        skipped.add("tiered or metered prices");
        continue;
      }
      interval = months(p.recurring.interval, p.recurring.interval_count);
      value += (amount * (item.quantity ?? 1)) / interval;
    }
    const coupon = s.discount?.coupon;
    if (coupon?.duration === "forever") {
      if (coupon.percent_off) value *= 1 - coupon.percent_off / 100;
      else if (coupon.amount_off) value = Math.max(0, value - coupon.amount_off / interval);
    }
    minor += value;
    subscribers++;
  }
  return { minor, subscribers, skipped: [...skipped] };
}

/** P&L rows from charges with their invoice expanded: amount minus refunds and tax. */
export function stripePayments(charges, currency, since = "") {
  return charges
    .filter((c) => c.paid && c.status === "succeeded" && c.currency === currency)
    .map((c) => {
      const invoice = typeof c.invoice === "object" ? c.invoice : null;
      const kind = !c.invoice ? "One-time" : invoice?.billing_reason === "subscription_create" ? "New subscriber" : "Renewal";
      return {
        title: `${kind}: ${c.billing_details?.name || c.billing_details?.email || "customer"}`,
        income: true,
        amount: Math.max(0, c.amount - c.amount_refunded - (invoice?.tax ?? 0)) / unit(currency),
        date: new Date(c.created * 1000).toLocaleDateString("sv"),
      };
    })
    .filter((r) => r.amount > 0 && r.date >= since);
}

/** One currency per dashboard: subscriptions and charges in other currencies are skipped with a warning. */
export function stripe({ key, currency = "usd", since = "", name = "Stripe" } = {}) {
  currency = currency.toLowerCase();
  async function list(path, params) {
    const out = [];
    let after;
    do {
      const query = new URLSearchParams({ limit: "100", ...params, ...(after && { starting_after: after }) });
      const body = await getJson(`https://api.stripe.com/v1/${path}?${query}`, {
        headers: { Authorization: `Bearer ${key}`, "Stripe-Version": VERSION },
      });
      out.push(...body.data);
      after = body.has_more ? body.data.at(-1).id : undefined;
    } while (after);
    return out;
  }
  const load = memo(async () => {
    if (!key) throw new Error("no API key");
    const [active, pastDue, charges] = await Promise.all([
      list("subscriptions", { status: "active" }),
      list("subscriptions", { status: "past_due" }),
      list("charges", { "expand[]": "data.invoice", ...(since && { "created[gte]": String(Date.parse(since) / 1000) }) }),
    ]);
    const { minor, subscribers, skipped } = stripeMrr([...active, ...pastDue], currency);
    if (skipped.length) console.warn(`${name}: not counted in MRR: ${skipped.join(", ")}`);
    return { mrr: minor / unit(currency), subscribers, payments: stripePayments(charges, currency, since) };
  }, 60_000);
  return {
    name,
    revenue: async () => {
      const { mrr, subscribers } = await load();
      return { mrr, subscribers };
    },
    pnl: async () => (await load()).payments,
  };
}
