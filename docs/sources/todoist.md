# Todoist

Feeds `tasks`. The Telegram bot can also add, move, rename and complete Todoist tasks.

1. Todoist > Settings > Integrations > Developer > copy the API token.
2. `.env`: `TODOIST_TOKEN=...`
3. Config. `filter` is a Todoist filter query; without it, every active task:

```js
const todo = todoist({ token: process.env.TODOIST_TOKEN, filter: "today | overdue | p1 | p2" });
export default {
  tasks: [todo],
  bot: { tasks: todo }, // or builtinTasks() to keep bot tasks separate and Todoist read-only
};
```

How tasks land on the matrix:

| Todoist | Importance | | Due | Urgency |
|---|---|---|---|---|
| p1 | 10 | | today or overdue | 10 |
| p2 | 8 | | tomorrow | 9 |
| p3 | 6 | | within 3 days | 8 |
| p4 (default) | 5 | | within a week | 6 |
| | | | within 2 weeks | 4 |
| | | | within a month | 3 |
| | | | no date | 2 |
| | | | later | 1 |

`/move 3 8 2` from the bot sets the nearest priority and a due date that gives that urgency (urgency 2
removes the due date). The scale has steps, so a task may land one notch off what you typed.
A task sent without scores keeps Todoist's defaults.
