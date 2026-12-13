# Google Sheets

Feeds any widget from a private sheet. The first row of the range is the header.

1. console.cloud.google.com: create a project, enable the Google Sheets API.
2. IAM > Service accounts > create one (no roles needed) > Keys > Add key > JSON. Save it as
   `secrets/service-account.json` (the `secrets/` folder is git-ignored).
3. Share the sheet with the service account's email (`...@....iam.gserviceaccount.com`) as a Viewer.
4. `.env`: `GOOGLE_KEY_FILE=secrets/service-account.json`
5. Config. `spreadsheet` is the long ID in the sheet's URL:

```js
pnl: [sheets({
  keyFile: process.env.GOOGLE_KEY_FILE, spreadsheet: "1AbC...", range: "P&L!A:D",
  fields: { title: "Title", amount: "Amount", date: "Date", income: { field: "Type", equals: "Income" } },
})],
```

Dates work as real date cells or as YYYY-MM-DD text. Amounts may carry a currency sign and thousands commas
("$1,200.50"); comma decimals ("1.200,50") are not read correctly yet. An expenses-only sheet can set
`income: { value: false }`. Empty rows are skipped.

No Google Cloud project? Publish the sheet as CSV and use the [CSV source](csv-json.md), but then anyone
with the link can read it.
