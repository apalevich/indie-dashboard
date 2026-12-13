// Bot task commands. parse(text) reads a message; run(store, state, command) carries it out against
// the store chosen in config.bot.tasks: builtinTasks(), todoist() or linear().
export const HELP = `Send a task with importance and urgency (0 to 10):
Ship cohort page 9 7

/list
/move 3 8 2
/name 3 New title
/done 3`;

const ok = (n) => n >= 0 && n <= 10;
const reply = (text) => ({ type: "reply", text });

export function parse(input) {
  const text = input.trim().replace(/\s+/g, " ");
  if (text.startsWith("/")) {
    const [, command, ref, rest = ""] = text.match(/^\/(\w+)(?:@\w+)?(?: (\d+))?(?: (.+))?$/) ?? [];
    if (command === "list") return { type: "list" };
    if (!["move", "name", "done"].includes(command) || !ref) return reply(HELP);
    if (command === "done") return { type: "done", ref: Number(ref) };
    if (command === "name") return rest ? { type: "name", ref: Number(ref), name: rest } : reply(`Use: /name ${ref} New title`);
    const move = rest.match(/^(\d+)[ ,]+(\d+)$/)?.slice(1).map(Number);
    return move?.every(ok) ? { type: "move", ref: Number(ref), i: move[0], u: move[1] } : reply(`Use: /move ${ref} 8 2 (numbers from 0 to 10)`);
  }
  if (!text) return reply(HELP);
  const match = text.match(/^(.+?)[ ,]+(\d+)[ ,]+(\d+)$/);
  return match && ok(Number(match[2])) && ok(Number(match[3]))
    ? { type: "add", name: match[1], i: Number(match[2]), u: Number(match[3]) }
    : { type: "add", name: text };
}

const show = (ref, t) => `${ref}. ${t.name} (I ${t.i}, U ${t.u})`;
// The bot's own tasks keep their short numeric ids; tracker tasks are numbered as listed.
const refOf = (task, n) => (Number.isInteger(task.id) ? task.id : n + 1);

/**
 * `state.refs` maps the numbers the user saw to task ids, so "/done 3" hits the task shown
 * as 3 even if the tracker changed since. The caller saves `state`.
 */
export async function run(store, state, command) {
  state.refs ??= {};
  if (command.type === "reply") return command.text;
  if (command.type === "list") {
    const tasks = await store.tasks();
    state.refs = Object.fromEntries(tasks.map((t, n) => [refOf(t, n), t.id]));
    return tasks.length ? tasks.map((t, n) => show(refOf(t, n), t)).join("\n") : "No tasks.";
  }
  if (command.type === "add") {
    const { name, i, u } = command;
    const task = await store.addTask(i === undefined ? { name } : { name, i, u });
    const ref = Number.isInteger(task.id) ? task.id : Math.max(0, ...Object.keys(state.refs).map(Number)) + 1;
    state.refs[ref] = task.id;
    return `Added ${show(ref, task)}${i === undefined ? `\nNo scores given. Move it: /move ${ref} 8 2` : ""}`;
  }
  if (state.refs[command.ref] === undefined) await run(store, state, { type: "list" });
  const id = state.refs[command.ref];
  const missing = `No task ${command.ref}. See /list`;
  if (id === undefined) return missing;
  if (command.type === "done") {
    const task = await store.doneTask(id);
    delete state.refs[command.ref];
    return task ? `Done: ${task.name}` : missing;
  }
  const task = await store.updateTask(id, command.type === "move" ? { i: command.i, u: command.u } : { name: command.name });
  return task ? show(command.ref, task) : missing;
}
