// The Telegram bot's own task list, kept in tasks.json next to the code.
import path from "node:path";
import { readJson, writeJson } from "../load.mjs";

export function builtinTasks({ file = path.join(import.meta.dirname, "..", "tasks.json"), name: label = "Bot tasks" } = {}) {
  const read = () => readJson(file, []);
  const find = (tasks, id) => tasks.find((t) => String(t.id) === String(id));
  return {
    name: label,
    tasks: async () => read(),
    async addTask({ name, i, u }) {
      const tasks = read();
      const task = { id: Math.max(0, ...tasks.map((t) => t.id)) + 1, name, i: i ?? 5, u: u ?? 5 }; // unscored: the middle
      writeJson(file, [...tasks, task]);
      return task;
    },
    async updateTask(id, change) {
      const tasks = read();
      const task = find(tasks, id);
      if (!task) return null;
      const changed = { ...task, ...change };
      writeJson(file, tasks.map((t) => (t === task ? changed : t)));
      return changed;
    },
    async doneTask(id) {
      const tasks = read();
      const task = find(tasks, id);
      if (task) writeJson(file, tasks.filter((t) => t !== task));
      return task ?? null;
    },
  };
}
