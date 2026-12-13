# Notion

Feeds any widget from a database: P&L entries, follow-ups, even tasks.

1. notion.so/profile/integrations > New integration (internal), read content only. Copy the token.
2. Open the database > ... > Connections > add the integration.
3. Database menu > Copy data source ID (Notion API version 2025-09-03 reads data sources, not database IDs).
4. `.env`: `NOTION_TOKEN=ntn_...`
5. Config, mapping widget fields to your property names:

```js
pnl: [notion({
  token: process.env.NOTION_TOKEN, dataSource: "your-data-source-id",
  fields: { title: "Title", amount: "Amount", date: "Date", income: { field: "Type", equals: "Income" } },
})],
leads: [notion({
  token: process.env.NOTION_TOKEN, dataSource: "...",
  fields: { name: "Name", channel: "Channel", who: "Who", state: "State", next: "Next action" },
})],
```

Readable property types: title, text, number, select, status, multi-select (joined), date (its start),
checkbox, formula, URL, email, phone, unique ID.
