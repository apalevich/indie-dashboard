# CSV and JSON

The way to plug in anything without a ready source: a file another script writes, or a URL served by
n8n, Zapier, Make, a serverless function or a published Google Sheet.

```js
// A file, relative to the dashboard folder. Columns named like the widget's fields need no mapping.
leads: [csv({ file: "data/leads.csv" })],

// A URL, with headers if it needs auth.
pnl: [csv({ url: "https://example.com/expenses.csv", headers: { Authorization: `Bearer ${process.env.MY_KEY}` },
  fields: { title: "Item", amount: "Cost", date: "Date", income: { value: false } } })],

// One JSON for every widget:
// { "revenue": { "mrr": 120, "subscribers": 6 }, "pnl": [...], "leads": [...], "tasks": [...] }
const hook = json({ url: "https://n8n.example.com/webhook/dashboard" });
export default { revenue: [hook], pnl: [hook], leads: [hook], tasks: [hook] };
```

A JSON array works for one widget at a time. For `revenue`, the last row counts, so a log of monthly
MRR works too. CSV: comma separated, quotes as in RFC 4180, header in the first row. Fetched at most once a minute.
