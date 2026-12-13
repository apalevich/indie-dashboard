// Copy to dashboard.config.mjs and edit. Secrets go in .env (see .env.example) and are read here
// with process.env. Each widget takes a list of sources; their data is merged.
// Every source has a page in docs/sources/. Run `npm run doctor` to see what each one returns.
import { airtable, builtinTasks, csv, json, lemonsqueezy, linear, notion, postgres, sheets, stripe, todoist } from "./sources/index.mjs";

const botTasks = builtinTasks(); // the Telegram bot's own task list, in tasks.json

export default {
  currency: "USD",

  // The ladder on the PROGRESS tab: your own MRR goals. These are placeholders: give each one the MRR
  // and the name of what it means to you ("Quit the day job"); note is optional. Any order; [] hides the ladder.
  goals: [
    { mrr: 500, name: "Goal 1", note: "edit me" },
    { mrr: 1000, name: "Goal 2" },
    { mrr: 2500, name: "Goal 3" },
    { mrr: 5000, name: "Goal 4" },
  ],

  // MRR and subscribers.
  revenue: [
    json({ file: "examples/revenue.json" }), // remove once a real source is set up
    // stripe({ key: process.env.STRIPE_KEY }),
    // lemonsqueezy({ key: process.env.LS_API_KEY }),
  ],

  // Income and losses. Payment sources (Stripe, LemonSqueezy) add every payment here by themselves.
  pnl: [
    csv({ file: "examples/pnl.csv" }),
    // stripe({ key: process.env.STRIPE_KEY }), // the same source can feed two widgets; it fetches once
    // sheets({
    //   keyFile: process.env.GOOGLE_KEY_FILE, spreadsheet: "1AbC...", range: "P&L!A:D",
    //   fields: { title: "Title", amount: "Amount", date: "Date", income: { field: "Type", equals: "Income" } },
    // }),
    // postgres({ url: process.env.DATABASE_URL, query: "select title, amount, kind = 'income' as income, day as date from ledger" }),
  ],

  // Follow-ups for the CRM tab: name, channel, who, state, next (the date of the next action).
  leads: [
    csv({ file: "examples/leads.csv" }),
    // notion({ token: process.env.NOTION_TOKEN, dataSource: "...",
    //   fields: { name: "Name", channel: "Channel", who: "Who", state: "State", next: "Next action" } }),
    // airtable({ token: process.env.AIRTABLE_TOKEN, base: "app...", table: "Follow-ups", view: "Open",
    //   fields: { name: "Name", channel: "Channel", who: "Company", state: "Notes", next: "Next step" } }),
  ],

  // The Eisenhower matrix: i (importance) and u (urgency), 0 to 10.
  tasks: [
    botTasks,
    // todoist({ token: process.env.TODOIST_TOKEN, filter: "today | overdue | p1 | p2" }),
    // linear({ key: process.env.LINEAR_KEY, team: "ENG" }),
  ],

  // Where task messages to the Telegram bot go: botTasks, or a todoist(...) / linear(...) source
  // (keep it in a const and list it in tasks too). Leave bot out and the bot only opens the dashboard.
  bot: { tasks: botTasks },
};
