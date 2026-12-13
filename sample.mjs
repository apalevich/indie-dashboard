// Fake data for design work: node render.mjs --sample
const lead = (name, channel, next, who, state) => ({ name, channel, next, who, state });

/** Sample data with dates relative to `now`, so tests can pin it. */
export const sampleAt = (now) => {
const day = (n) => new Date(now.getTime() + n * 864e5).toLocaleDateString("sv");
const ok = (data) => ({ data, stale: [] });
return {
  revenue: ok({ mrr: 105.31, subscribers: 5 }),
  pnl: ok([
    { title: "New subscriber: Jane Sample", income: true, amount: 15, date: day(-1) },
    { title: "Renewal: Иван Примеров", income: true, amount: 29.99, date: day(-6) },
    { title: "FILL server costs", income: false, amount: null, date: null },
    ...Array.from({ length: 20 }, (_, i) => ({ title: ["Designer", "Data API", "Консультация по LinkedIn", "Domain names and email hosting for the next two years"][i % 4], income: i % 4 === 2, amount: [500, 40, 150, 22.5][i % 4], date: day(-i * 12) }))]),
  leads: ok([
    lead("Anna Example", "LinkedIn", day(-2), "Owner of a 12-person design agency in Belgrade", "Asked how suggested posts work. I replied and invited them to sign up. They asked me to come back next month."),
    lead("Пётр Образцов", "Telegram", day(0), "Руководитель B2B-агентства, ведёт LinkedIn пяти клиентам", "Интересуется командным тарифом. Обещал показать продукт партнёру и вернуться с вопросами."),
    lead("Maximilian Longname-Hyphenated", "Email", day(3), "Founder of a recruiting company that places senior engineers across Europe and wants its recruiters to comment daily", "Very long note. ".repeat(20)),
    lead("Sam Test", "Telegram", day(9), "Consultant", "Waiting for a demo"),
    lead("No Date", "", null, "", ""), lead("Lee Demo", "LinkedIn", day(30), "Head of sales", "Come back next month"),
    lead("Kim Page Two", "Email", day(40), "Coach", "Sent pricing")]),
  tasks: ok([["Ship cohort page", 9, 8], ["Fix ads", 9, 8], ["Запустить рекламу", 9, 8], ["Answer Fedor", 9, 8], ["Call the accountant", 8, 9], ["Micro-CRM spec", 9, 3],
    ["Reply detection", 8, 3], ["Blog post about comments", 6, 2], ["Update LinkedIn banner", 2, 2], ["Very long task name that goes on and on", 10, 10],
    ["Corner", 0, 0], ["Invoice", 3, 10], ["Reels", 5, 5], ["Написать пост", 5, 5], ["Clean inbox 🔥", 2, 7]].map(([name, i, u], id) => ({ id, name, i, u }))),
};
};
export const sample = sampleAt(new Date());
