# Linear

Feeds `tasks` with your open issues (assigned to you, not completed or canceled). The Telegram bot can also
create, edit and complete issues.

1. Linear > Settings > Account > Security & access > Personal API keys > new key.
2. `.env`: `LINEAR_KEY=lin_api_...`
3. Config. `team` is the team key (the letters in issue IDs, e.g. ENG), needed only to create issues:

```js
const issues = linear({ key: process.env.LINEAR_KEY, team: "ENG" });
export default { tasks: [issues], bot: { tasks: issues } };
```

Importance from priority: Urgent 10, High 8, Medium 6, No priority 5, Low 3. Urgency from the due date,
as in the [Todoist table](todoist.md). The bot's `/done` moves the issue to the team's completed state;
new issues are assigned to you.
