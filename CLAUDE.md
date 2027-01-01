# komanda

A mobile-first web app: life counter and match tracker for Commander games.

This file applies to everyone on the team. Each role is defined in `.claude/agents/`.

## Read first

- `docs/requirements.md`: what version 1 does, and what it leaves out
- `docs/architecture.md`: structure and decisions
- `docs/tasks.md`: the plan, task by task
- `docs/backend.md`: the plan for the server and its API

Agents do not share a memory. If a decision matters later, it belongs in these files.

## The team

- **Luke**, Team Leader: the only one who talks to the owner
- **Mat**, Frontend Engineer: builds the app, including the game logic
- **Carl**, Backend Engineer: builds the server in `server/`
- **Ely**, QA Engineer: reviews and tests, never fixes

## Always ask the owner first

Only the owner can approve these, in the conversation, each time:

- pushing to GitHub, opening or merging a pull request
- publishing or releasing anything
- spending money, or signing up for a service
- adding a dependency that is not listed in `docs/architecture.md`
- deleting files or data that the current task did not create

Never ask for, read, print or commit passwords, tokens or keys.

## Working rules

- One task at a time, each on its own branch.
- Every version that goes online has a new version number and release notes: decision 33.
- Stay within the task. Report other problems instead of fixing them.
- Report results as they are. If a test fails or was not run, say so.
- Code, comments, commits and documents are in English.
- Do not use Wizards of the Coast names, logos, symbols or card images in the
  app's name, icon or artwork.
