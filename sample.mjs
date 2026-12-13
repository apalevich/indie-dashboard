// Fake data for design work: node render.mjs --sample
const lead = (name, channel, next, who, state) => ({ name, channel, next, who, state });

/** Sample data with dates relative to `now`, so tests can pin it. */
export const sampleAt = (now) => {
const day = (n) => new Date(now.getTime() + n * 864e5).toLocaleDateString("sv");
const ok = (data) => ({ data, stale: [] });
return {
  revenue: ok({ mrr: 1247.6, subscribers: 31 }),
  pnl: ok([
    { title: "Annual plan: Bluefin Analytics", income: true, amount: 588, date: day(-1) },
    { title: "Renewal: Harbor & Co", income: true, amount: 99, date: day(-6) },
    { title: "FILL server costs", income: false, amount: null, date: null },
    ...Array.from({ length: 20 }, (_, i) => ({ title: ["Contractor: onboarding emails", "AWS and Postmark", "Annual plan: Northwind Logistics", "Domain names and email hosting for the next two years"][i % 4], income: i % 4 === 2, amount: [450, 79, 540, 120][i % 4], date: day(-i * 12) }))]),
  leads: ok([
    lead("Anna Example", "LinkedIn", day(-2), "Head of operations at a 40-person logistics company", "Asked about SSO and an invoice instead of a card. I sent the security page. They want a call next week."),
    lead("Peter Sample", "Email", day(0), "Owner of a B2B marketing agency with 12 clients", "Interested in the team plan. Will show it to his partner and come back with questions."),
    lead("Maximilian Longname-Hyphenated", "Email", day(3), "Head of RevOps at a recruiting company that places senior engineers across Europe and wants one report for every recruiter", "Very long note. ".repeat(20)),
    lead("Sam Test", "Telegram", day(9), "Fractional CFO", "Waiting for a demo"),
    lead("No Date", "", null, "", ""), lead("Lee Demo", "LinkedIn", day(30), "VP of sales", "Trial ends next month"),
    lead("Kim Page Two", "Email", day(40), "Agency founder", "Sent annual pricing")]),
  tasks: ok([["Ship SSO for Acme pilot", 9, 8], ["Fix failed-payment emails", 9, 8], ["Win back churned customer", 9, 8], ["Answer Northwind's security review", 9, 8], ["Call the accountant", 8, 9], ["Usage-based pricing spec", 9, 3],
    ["Onboarding checklist", 8, 3], ["Case study with Bluefin", 6, 2], ["Update LinkedIn banner", 2, 2], ["Very long task name that goes on and on", 10, 10],
    ["Corner", 0, 0], ["Invoice", 3, 10], ["Changelog post", 5, 5], ["Pricing page test", 5, 5], ["Clean up Stripe coupons 🔥", 2, 7]].map(([name, i, u], id) => ({ id, name, i, u }))),
};
};
export const sample = sampleAt(new Date());
