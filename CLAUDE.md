# CLAUDE.md

@AGENTS.md

## Notes for Claude Code

- Start a customization by reading `dashboard.config.mjs` (or the example if it doesn't exist yet) and the
  `docs/sources/` page of the tool the user names.
- Let `npm run doctor` show real column names and errors before you edit `fields`. Its output can contain the
  user's business data: summarize it, don't paste it back in full.
- Keys: add the empty variable to `.env` and ask the user to fill it in. Don't read `.env` values aloud.
- For a layout change, render with `npm run sample` and look at the PNGs in `out/` before reporting done.
