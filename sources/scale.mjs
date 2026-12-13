// Task trackers have a priority and a due date; the matrix wants importance and urgency (0 to 10).

/** Nearest pair by its second value: [[priority, importance], ...] in preference order. */
const nearest = (pairs, value) => pairs.reduce((best, pair) => (Math.abs(pair[1] - value) < Math.abs(best[1] - value) ? pair : best));

export const importanceOf = (pairs, priority) => pairs.find(([p]) => p === priority)?.[1] ?? 5;
export const priorityFor = (pairs, importance) => nearest(pairs, importance)[0];

// [days left, urgency]: a task due within that many days gets that urgency; no date is 2.
const URGENCY = [[0, 10], [1, 9], [3, 8], [7, 6], [14, 4], [30, 3], [60, 1]];

const days = (date, day) => Math.round((Date.parse(date.slice(0, 10)) - Date.parse(day)) / 864e5);
const addDays = (day, n) => new Date(Date.parse(day) + n * 864e5).toISOString().slice(0, 10);

export const urgencyOf = (due, day) => (due ? (URGENCY.find(([d]) => days(due, day) <= d) ?? URGENCY.at(-1))[1] : 2);

/** The due date (YYYY-MM-DD) that gives `urgency`, or null for "no date". Lossy: it snaps to the table. */
export const dueFor = (urgency, day) => {
  const [d] = nearest([...URGENCY, [null, 2]], urgency);
  return d == null ? null : addDays(day, d);
};

export const today = () => new Date().toLocaleDateString("sv");
