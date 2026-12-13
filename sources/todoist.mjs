// Todoist: tasks for the matrix (priority → importance, due date → urgency). The bot can write back.
import { getJson } from "../load.mjs";
import { dueFor, importanceOf, priorityFor, today, urgencyOf } from "./scale.mjs";

// API priority 4 is the app's p1. p4 (1) is Todoist's default, so it sits in the middle.
const PRIORITY = [[4, 10], [3, 8], [2, 6], [1, 5]];

export const todoistTask = (t, day = today()) =>
  ({ id: t.id, name: t.content, i: importanceOf(PRIORITY, t.priority), u: urgencyOf(t.due?.date, day) });

/** Only the fields that change; a task added without scores keeps Todoist's defaults. */
export function todoistChange({ name, i, u }, day = today()) {
  const due = u === undefined ? undefined : dueFor(u, day);
  return {
    ...(name !== undefined && { content: name }),
    ...(i !== undefined && { priority: priorityFor(PRIORITY, i) }),
    ...(due === null && { due_string: "no date" }),
    ...(due && { due_date: due }),
  };
}

/** `filter`: a Todoist filter query such as "today | overdue | p1"; without it, all active tasks. */
export function todoist({ token, filter, name = "Todoist" } = {}) {
  const api = (path, { body, method = body ? "POST" : "GET" } = {}) => {
    if (!token) throw new Error("no API token");
    return getJson(`https://api.todoist.com/api/v1/${path}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body && { "Content-Type": "application/json" }) },
      ...(body && { body: JSON.stringify(body) }),
    });
  };
  return {
    name,
    async tasks() {
      const out = [];
      let cursor;
      do {
        const query = new URLSearchParams({ limit: "200", ...(filter && { query: filter }), ...(cursor && { cursor }) });
        const body = await api(`${filter ? "tasks/filter" : "tasks"}?${query}`);
        out.push(...body.results);
        cursor = body.next_cursor;
      } while (cursor);
      const day = today();
      return out.map((t) => todoistTask(t, day));
    },
    addTask: async (task) => todoistTask(await api("tasks", { body: todoistChange(task) })),
    updateTask: async (id, change) => todoistTask(await api(`tasks/${id}`, { body: todoistChange(change) })),
    async doneTask(id) {
      const task = await api(`tasks/${id}`);
      await api(`tasks/${id}/close`, { method: "POST" });
      return todoistTask(task);
    },
  };
}
