# Airtable

Feeds any widget from a table.

1. airtable.com/create/tokens > new token with scope `data.records:read`, access to the base.
2. `.env`: `AIRTABLE_TOKEN=pat...`
3. Config. `base` is the `app...` part of the base's URL; `view` (optional) applies that view's filter and sort:

```js
leads: [airtable({
  token: process.env.AIRTABLE_TOKEN, base: "appXXXX", table: "Follow-ups", view: "Open",
  fields: { name: "Name", channel: "Channel", who: "Company", state: "Notes", next: "Next step" },
})],
```
