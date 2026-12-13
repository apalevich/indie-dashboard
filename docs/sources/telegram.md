# Telegram bot and its task list

The bot is private: it answers only your chat. It keeps a task list (or writes to Todoist or Linear) and has a
"Dashboard" button that opens the dashboard as a Telegram mini app.

1. @BotFather > /newbot > copy the token into `.env` as `TELEGRAM_BOT_TOKEN`.
2. `npm start`, write anything to the bot; the log shows `Message from chat 123...`. Put that number in
   `TELEGRAM_CHAT_ID` and restart.
3. The mini app needs the dashboard on HTTPS: set `MINIAPP_URL=https://dash.example.com/`.

Messages:

```
Ship cohort page 9 7     adds a task with importance 9 and urgency 7 (0 to 10)
Call the accountant      adds a task without scores (the middle of the matrix)
/list                    numbered tasks
/move 3 8 2              new importance and urgency
/name 3 New title
/done 3
```

`bot: { tasks: builtinTasks() }` keeps tasks in `tasks.json`; `bot: { tasks: todoist(...) }` or `linear(...)`
writes to the tracker instead. List the same source under `tasks` to see them on the matrix.
