# LemonSqueezy

Feeds `revenue` (MRR, subscribers) and `pnl` (one income row per payment).

1. LemonSqueezy > Settings > API > new key, in live mode (test-mode records are ignored).
2. `.env`: `LS_API_KEY=...`
3. Config:

```js
const ls = lemonsqueezy({ key: process.env.LS_API_KEY, since: "2025-04-01" });
export default { revenue: [ls], pnl: [ls] };
```

MRR counts active and past-due subscriptions at their full renewal price per month. Payments: subscription
invoices and one-time orders, minus tax and refunds; a subscription's first payment is counted once.
`since` (optional) drops older payments, for example from a product you no longer count. Amounts are in USD.
