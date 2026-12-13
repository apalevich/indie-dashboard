// The three tabs as SVG, 2480 wide: 1860 high on the Kindle Scribe (landscape), 1150 in the
// Telegram mini app on a phone held sideways. JetBrains Mono is 0.6 em wide per character,
// so text widths are plain arithmetic.
export const W = 2480;
export const KINDLE = { h: 1860, mrrY: 330, mrrSize: 150, ladderTop: 550, allTimeY: 900, midY: 900, crmRows: 3, cardH: 530, stateLines: 4 };
export const WIDE = { h: 1150, mrrY: 260, mrrSize: 120, ladderTop: 440, allTimeY: 740, midY: 600, crmRows: 2, cardH: 455, stateLines: 3 };
const TOP = 150; // header height; the tap zones in dashboard.koplugin/main.lua match it.
// The plugin also draws the battery level below "Updated" (x 1570 to 1890, y 70 to 140).
const GRAY = "#666";
const LIGHT = "#ccc";

const clean = (s) => String(s ?? "").replace(/[\p{Extended_Pictographic}\u{FE0F}\u{200D}]/gu, "").replace(/\s+/g, " ").trim();
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const width = (s, size) => s.length * size * 0.6;
export const cut = (s, n) => (s.length > n ? `${s.slice(0, n - 1).trimEnd()}…` : s);
/** Money in the dashboard's currency: whole units for totals, cents only where there are any. */
export const money = (currency = "USD") => {
  const format = (n, digits) => new Intl.NumberFormat("en-US", { style: "currency", currency, minimumFractionDigits: digits, maximumFractionDigits: digits ? 2 : 0 }).format(n);
  return { whole: (n) => format(Math.round(n), 0), exact: (n) => format(n, n % 1 ? 2 : 0) };
};
const shortDate = (d, options = { day: "numeric", month: "short" }) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("en-GB", options);

const t = (x, y, s, size, { bold, fill = "#000", anchor = "start" } = {}) =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}"${bold ? ' font-weight="700"' : ""}>${esc(s)}</text>`;
const rect = (x, y, w, h, attrs) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" ${attrs}/>`;
const line = (x1, y1, x2, y2, width = 3, stroke = "#000", extra = "") =>
  `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" ${extra}/>`;

export function wrap(s, chars, maxLines) {
  const lines = [""];
  for (let word of clean(s).split(" ")) {
    const last = lines.at(-1);
    if (last && last.length + 1 + word.length <= chars) {
      lines[lines.length - 1] = `${last} ${word}`;
      continue;
    }
    if (last) lines.push("");
    for (; word.length > chars; word = word.slice(chars)) lines.splice(-1, 1, word.slice(0, chars), "");
    lines[lines.length - 1] = word;
  }
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] = `${lines[maxLines - 1].slice(0, chars - 1)}…`;
  }
  return lines;
}

function page(active, body, { now, L, pageNo = 1, pages = 1, stale = [] }) {
  const H = L.h;
  const tabs = ["PROGRESS", "P&L", "CRM"].map((name, i) => {
    const on = i === active;
    const label = on && pages > 1 ? `${name} ${pageNo}/${pages}` : name;
    return (on ? rect(60 + i * 500, 0, 500, TOP, 'fill="#000"') : "") +
      t(310 + i * 500, 95, label, 54, { bold: true, anchor: "middle", fill: on ? "#fff" : "#000" });
  });
  const time = now.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  const date = now.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const warning = stale.map(({ name, since }) =>
    since === "never" ? `${name}: no data yet`
      : `${name}: data from ${shortDate(since.slice(0, 10))}`).join(" · ");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="JetBrains Mono">
${rect(0, 0, W, H, 'fill="#fff"')}${line(0, TOP, W, TOP, 6)}${tabs.join("")}
${t(1730, 58, `Updated ${date} ${time}`, 27, { anchor: "middle" })}
${t(2050, 92, "Refresh", 46, { bold: true, anchor: "middle" })}${t(2340, 92, "Close", 46, { bold: true, anchor: "middle" })}
${body}${warning ? rect(0, H - 56, W, 56, 'fill="#000"') + t(60, H - 16, warning, 34, { bold: true, fill: "#fff" }) : ""}</svg>`;
}

/** `goals`: [{ mrr: 500, name: "Bicycle", note: "$250" }, ...] from the config, lowest first. */
function ladder(revenue, L, goals, fmt) {
  const x = 80, barWidth = 90, bottom = L.h - 80, step = (bottom - L.ladderTop) / goals.length;
  const out = [];
  if (revenue) {
    const next = goals.find((g) => revenue.mrr < g.mrr);
    out.push(
      t(x, L.mrrY, fmt.whole(revenue.mrr), L.mrrSize, { bold: true }),
      t(x, L.mrrY + 70, `MRR · ${revenue.subscribers} subscriber${revenue.subscribers === 1 ? "" : "s"}`, 38, { fill: GRAY }),
      goals.length ? t(x, L.mrrY + 140, next ? `${fmt.whole(Math.ceil(next.mrr - revenue.mrr))} to ${next.name}` : "All goals reached", 42, { bold: true }) : "");
  } else out.push(t(x, L.mrrY, "No data", 110, { bold: true }));

  goals.forEach(({ mrr: goal, name, note }, i) => {
    const from = i ? goals[i - 1].mrr : 0;
    // Steps have equal height: on a true scale the first one would be 4% of the bar.
    const share = revenue ? Math.min(1, Math.max(0, (revenue.mrr - from) / (goal - from))) : 0;
    const y = bottom - (i + 1) * step;
    const won = share === 1;
    out.push(
      rect(x, y, barWidth, step, 'fill="#fff" stroke="#000" stroke-width="4"'),
      rect(x, y + step * (1 - share), barWidth, step * share, 'fill="#000"'),
      line(x + barWidth, y, x + barWidth + 30, y, 4),
      t(x + barWidth + 50, y + 42, `${fmt.whole(goal)}${won ? " ✓" : ""}`, 44, { bold: true }),
      t(x + barWidth + 50, y + 92, cut(note ? `${name} ${note}` : name, 20), 36, { fill: won ? GRAY : "#000" }));
  });
  return out.join("");
}

const plotFor = (L) => ({ x: 860, y: 230, w: 1540, h: L.h - 360 });
const LABEL = 38;
const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

/** Puts each task name next to its dot, moving it up or down until it's free. */
export function placeTasks(tasks, PLOT = plotFor(KINDLE)) {
  const at = (n) => Math.min(10, Math.max(0, n ?? 5)) / 10; // tasks can come from any source
  const dots = tasks.map((task) => ({
    cx: PLOT.x + 30 + at(task.u) * (PLOT.w - 60),
    cy: PLOT.y + 30 + (1 - at(task.i)) * (PLOT.h - 60),
  }));
  const taken = dots.map(({ cx, cy }) => ({ x: cx - 16, y: cy - 16, w: 32, h: 32 }));
  return tasks.map((task, index) => {
    const { cx, cy } = dots[index];
    const name = cut(clean(task.name), 28);
    const w = width(name, LABEL), h = 46;
    for (let n = 0; n < 70; n++) {
      const shift = Math.ceil(n / 2) * 24 * (n % 2 ? 1 : -1);
      for (const x of [cx + 26, cx - 26 - w]) {
        const box = { x, y: cy - h / 2 + shift, w, h };
        const padded = { ...box, x: x - 24, w: w + 48 }; // a gap between neighbours
        const inside = x >= PLOT.x && x + w <= PLOT.x + PLOT.w && box.y >= PLOT.y && box.y + h <= PLOT.y + PLOT.h;
        if (inside && !taken.some((other) => hit(other.name ? padded : box, other))) {
          taken.push({ ...box, name });
          return { name, cx, cy, box, moved: Math.abs(shift) > 24 };
        }
      }
    }
    return { name: "", cx, cy, box: { x: cx, y: cy, w: 0, h: 0 }, moved: false }; // ~100+ tasks
  });
}

function matrix(tasks, L) {
  const plot = plotFor(L);
  const { x, y, w, h } = plot;
  const corner = (cx, cy, s, anchor) => t(cx, cy, s, 34, { fill: "#888", anchor });
  return [
    rect(x, y, w, h, 'fill="none" stroke="#000" stroke-width="4"'),
    line(x + w / 2, y, x + w / 2, y + h), line(x, y + h / 2, x + w, y + h / 2),
    t(x, y - 22, "↑ Important", 38, { bold: true }),
    corner(x + w / 2 - 20, y - 22, "Plan", "end"), t(x + w, y - 22, "Do now", 38, { bold: true, anchor: "end" }),
    corner(x, y + h + 48, "Drop", "start"), corner(x + w / 2 + 20, y + h + 48, "Quick or delegate", "start"),
    t(x + w, y + h + 48, "Urgent →", 38, { bold: true, anchor: "end" }),
    tasks.length ? "" : t(x + w / 2, y + h / 2 - 40, "No tasks.", 44, { anchor: "middle" }),
    ...placeTasks(tasks, plot).flatMap(({ name, cx, cy, box, moved }) => [
      moved ? line(cx, cy, box.x > cx ? box.x : box.x + box.w, box.y + box.h / 2, 2, GRAY) : "",
      `<circle cx="${cx}" cy="${cy}" r="14" stroke="#fff" stroke-width="3"/>`,
      // White background, so the centre lines don't strike through names.
      rect(box.x - 4, box.y + 2, box.w + 8, box.h - 4, 'fill="#fff"') + t(box.x, box.y + 35, name, LABEL),
    ]),
  ].join("");
}

const chunk = (rows, size) =>
  Array.from({ length: Math.max(1, Math.ceil(rows.length / size)) }, (_, i) => rows.slice(i * size, (i + 1) * size));

export function totals(rows) {
  const sum = (income) => rows.filter((r) => r.income === income).reduce((n, r) => n + (r.amount ?? 0), 0);
  return { income: sum(true), losses: sum(false), net: sum(true) - sum(false) };
}

function pnlPages(rows, complete, today, meta) {
  const { L, fmt } = meta;
  // Undated and unpriced rows go first: they're waiting to be filled in.
  const key = (r) => (r.date && r.amount != null ? r.date : "9999");
  const sorted = [...rows].sort((a, b) => key(b).localeCompare(key(a)));
  const block = (y, title, sums) => [
    t(80, y, title, 44, { bold: true }), line(80, y + 24, 720, y + 24, 4),
    ...[["Income", sums.income], ["Losses", sums.losses], ["Net", sums.net]].map(([label, n], i) =>
      t(80, y + 110 + i * 100, label, 48, { fill: i < 2 ? GRAY : "#000", bold: i === 2 }) +
      t(720, y + 110 + i * 100, complete ? fmt.whole(n) : "?", i === 2 ? 76 : 60, { bold: i === 2, anchor: "end" })),
  ].join("");
  const month = rows.filter((r) => r.date?.startsWith(today.slice(0, 7)));
  const left = block(290, shortDate(today, { month: "long", year: "numeric" }), totals(month)) +
    block(L.allTimeY, "All time", totals(rows)) + line(800, TOP, 800, L.h);
  const pages = chunk(sorted, Math.floor((L.h - 364) / 88) + 1);
  return pages.map((entries, p) => page(1, left + entries.map((r, i) => {
    const y = 250 + i * 88;
    const amount = r.amount == null ? "no amount" : `${r.income ? "+" : "-"}${fmt.exact(r.amount)}`;
    return t(860, y, r.date ? shortDate(r.date, { day: "2-digit", month: "short", year: "2-digit" }) : "no date", 38, { fill: GRAY }) +
      t(1140, y, cut(clean(r.title), 36), 42) +
      t(2420, y, amount, 44, { bold: r.income, anchor: "end" }) + line(860, y + 28, 2420, y + 28, 2, LIGHT);
  }).join("") + (rows.length ? "" : t(1610, L.midY, "No entries yet", 48, { anchor: "middle" })),
  { ...meta, pageNo: p + 1, pages: pages.length }));
}

function crmPages(leads, today, meta) {
  const { L } = meta;
  const sorted = [...leads].sort((a, b) => (a.next ?? "9999").localeCompare(b.next ?? "9999"));
  const w = 1160, h = L.cardH;
  const pages = chunk(sorted, L.crmRows * 2);
  return pages.map((cards, p) => page(2, cards.map((lead, i) => {
    const x = 60 + (i % 2) * (w + 40), y = TOP + 30 + Math.floor(i / 2) * (h + 20);
    const due = lead.next && lead.next <= today;
    const fill = due ? "#fff" : "#000", soft = due ? LIGHT : GRAY;
    const when = !lead.next ? "No date" : lead.next === today ? "TODAY" : shortDate(lead.next);
    return rect(x, y, w, h, `rx="16" fill="${due ? "#000" : "#fff"}" stroke="#000" stroke-width="4"`) +
      t(x + 40, y + 78, cut(clean(lead.name), 24), 54, { bold: true, fill }) +
      t(x + w - 40, y + 78, when, 48, { bold: true, fill, anchor: "end" }) +
      t(x + 40, y + 130, lead.channel || "No channel", 36, { fill: soft }) +
      wrap(lead.who, 49, 2).map((s, n) => t(x + 40, y + 195 + n * 48, s, 36, { fill: soft })).join("") +
      wrap(lead.state, 46, L.stateLines).map((s, n) => t(x + 40, y + 315 + n * 54, s, 38, { fill })).join("");
  }).join("") + (leads.length ? "" : t(W / 2, L.midY, "No follow-ups yet.", 48, { anchor: "middle" })),
  { ...meta, pageNo: p + 1, pages: pages.length }));
}

/**
 * `data`: { revenue, pnl, leads, tasks }, each { data, stale } from loadData().
 * Returns { "progress-1": svg, "pnl-1": svg, "crm-1": svg, ... }
 */
export function drawAll({ revenue, pnl, leads, tasks }, now = new Date(), L = KINDLE, { goals = [], currency = "USD" } = {}) {
  const today = now.toLocaleDateString("sv");
  const fmt = money(currency);
  const numbered = (name, pages) => pages.map((svg, i) => [`${name}-${i + 1}`, svg]);
  // Totals show "?" until every P&L source has delivered at least once.
  const complete = pnl.data != null && !pnl.stale.some((s) => s.since === "never");
  return Object.fromEntries([
    ["progress-1", page(0, ladder(revenue.data, L, goals, fmt) + line(800, TOP, 800, L.h) + matrix(tasks.data ?? [], L),
      { now, L, stale: [...revenue.stale, ...tasks.stale] })],
    ...numbered("pnl", pnlPages(pnl.data ?? [], complete, today, { now, L, fmt, stale: pnl.stale })),
    ...numbered("crm", crmPages(leads.data ?? [], today, { now, L, stale: leads.stale })),
  ]);
}
