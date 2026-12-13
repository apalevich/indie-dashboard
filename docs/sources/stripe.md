# Stripe

Feeds `revenue` (MRR, subscribers) and `pnl` (one income row per payment).

1. Stripe Dashboard > Developers > API keys > Create restricted key. Read access to Subscriptions,
   Charges, Invoices and Prices is enough. Use a test-mode key first to try it.
2. `.env`: `STRIPE_KEY=rk_live_...`
3. Config, the same source in both widgets (it fetches once):

```js
const pay = stripe({ key: process.env.STRIPE_KEY, currency: "usd", since: "2025-01-01" });
export default { revenue: [pay], pnl: [pay /*, your expenses source */] };
```

MRR follows Stripe's rules: active and past-due subscriptions, monthly-normalized, trials not counted,
tax not counted, "forever" coupons taken off. Not handled yet: other discount durations, several discounts
on one subscription, tiered and metered prices (they are skipped with a warning in the log).

One currency per dashboard: subscriptions and payments in other currencies are skipped with a warning.
`since` (optional) drops older payments. Payment rows: amount minus refunds and tax, titled
"New subscriber", "Renewal" or "One-time" with the customer's name.
