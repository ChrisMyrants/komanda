# komanda

A life counter and match tracker for Commander games. One phone on the table
keeps score, and the game history builds itself.

Status: a game can be played from setup to the final standings, with life totals,
commander damage, poison, elimination, undo and history. Every change is saved on the
device, so closing or reloading the app loses nothing. Past games are in a list, with their
details, and can be deleted there. The games exist only in the browser of that one device.
"Save a copy" in the past games puts all of them in a file, and "Load a copy" adds the
games of such a file that are not on the device yet. For a new game, the app suggests the
names and commanders of the saved games, and a finished game can have a note.
"Statistics" shows how often each player and each commander wins.

Try it on any phone: **https://chrismyrants.github.io/komanda/**. This is a test
version, and anyone with the address can open it.

- [Requirements](docs/requirements.md): what version 1 does
- [Architecture](docs/architecture.md): how it is built, and why
- [Tasks](docs/tasks.md): the plan and its progress

## First-time setup

You need [Node.js](https://nodejs.org) 22.18 or later in version 22, any version 24,
or 26 and later. Versions 23 and 25 are not supported by the test tools.

```
npm install
npx playwright install chromium
```

The second command downloads the browser used by `npm run test:e2e`.

## Commands

| Command                | What it does                                                         |
| ---------------------- | -------------------------------------------------------------------- |
| `npm run dev`          | Starts the app for development and prints its address                |
| `npm run build`        | Builds the app for release into `dist/`                              |
| `npm run lint`         | Looks for mistakes and forbidden imports with ESLint                 |
| `npm run format:check` | Checks the formatting with Prettier                                  |
| `npm run format`       | Fixes the formatting with Prettier                                   |
| `npm run typecheck`    | Checks the types with TypeScript                                     |
| `npm test`             | Runs the logic tests once with Vitest                                |
| `npm run test:e2e`     | Builds the app, starts it and runs the browser tests with Playwright |

GitHub runs all the checks above (lint, formatting, types, logic tests, build and
browser tests) on every pull request and every push to `main`.

## Publishing the test version

Merging changes nothing online. Publishing is a separate step, started by hand, and it
also works from the browser of a phone:

1. On GitHub, open [Actions > Publish](https://github.com/ChrisMyrants/komanda/actions/workflows/publish.yml).
2. Tap **Run workflow**, leave the branch on `main`, and confirm.
3. When the run is green, reload the app on the phone.

The run repeats all the checks and publishes only if they pass. From any other branch
it is skipped. To publish again, start a new run instead of repeating an old one,
because an old run publishes the old code.
