// LemonSqueezy: MRR and subscribers (revenue), payments (pnl). Needs a live-mode API key.
import { getJson, memo } from "../load.mjs";
import { months } from "../rows.mjs";

/** Full renewal price per month, in cents. `prices` is a Map of price id to its attributes. */
export function mrrCents(subscriptions, prices) {
  let cents = 0;
  for (const { attributes: s } of subscriptions) {
    const item = s.first_subscription_item;
    const p = prices.get(item.price_id);
    cents += (p.unit_price * item.quantity) / months(p.renewal_interval_unit, p.renewal_interval_quantity);
  }
  return cents;
}

export const paying = (subscriptions) =>
  subscriptions.filter((s) => ["active", "past_due"].includes(s.attributes.status));

/**
 * P&L rows. A subscription's first payment exists both as an order and as an
 * invoice, so orders that started a subscription are skipped.
 */
export function payments(subscriptions, invoices, orders, since = "") {
  const subscriptionOrders = new Set(subscriptions.map((s) => String(s.attributes.order_id)));
  const row = (title, a) => ({
    title: `${title}: ${a.user_name}`,
    income: true,
    amount: Math.max(0, a.total_usd - a.tax_usd - (a.refunded_amount_usd ?? 0)) / 100,
    date: a.created_at.slice(0, 10),
  });
  const settled = (r) => ["paid", "refunded", "partial_refund"].includes(r.attributes.status);
  return [
    ...invoices.filter(settled).map(({ attributes: a }) =>
      row(a.billing_reason === "initial" ? "New subscriber" : "Renewal", a)),
    ...orders.filter((o) => settled(o) && !subscriptionOrders.has(String(o.id)))
      .map(({ attributes: a }) => row("One-time", a)),
  ].filter((r) => r.amount > 0 && r.date >= since);
}

/** `since` (YYYY-MM-DD) drops older payments, e.g. from a product you no longer count. */
export function lemonsqueezy({ key, since = "", name = "LemonSqueezy" } = {}) {
  const ls = (path) => getJson(`https://api.lemonsqueezy.com/v1/${path}`, {
    headers: { Accept: "application/vnd.api+json", Authorization: `Bearer ${key}` },
  });
  async function all(resource) {
    const rows = [];
    for (let page = 1, last = 1; page <= last; page++) {
      const body = await ls(`${resource}?page[size]=100&page[number]=${page}`);
      rows.push(...body.data);
      last = body.meta.page.lastPage;
    }
    return rows.filter((r) => !r.attributes.test_mode);
  }
  const load = memo(async () => {
    if (!key) throw new Error("no API key");
    const [subscriptions, invoices, orders] = await Promise.all(["subscriptions", "subscription-invoices", "orders"].map(all));
    const active = paying(subscriptions);
    const ids = [...new Set(active.map((s) => s.attributes.first_subscription_item.price_id))];
    const prices = new Map(await Promise.all(ids.map(async (id) => [id, (await ls(`prices/${id}`)).data.attributes])));
    return { mrr: mrrCents(active, prices) / 100, subscribers: active.length, payments: payments(subscriptions, invoices, orders, since) };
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
