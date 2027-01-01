# komanda

A life counter and match tracker for Commander games. One phone on the table
keeps score, and the game history builds itself.

This is version 1. A game can be played from setup to the final standings, with life
totals, commander damage, poison, elimination, undo and history. Every change is saved on the
device, so closing or reloading the app loses nothing. Past games are in a list, with their
details, and can be deleted there. The games exist only in the browser of that one device.
"Save a copy" in the past games puts all of them in a file, and "Load a copy" adds the
games of such a file that are not on the device yet. For a new game, the app suggests the
names and commanders of the saved games, and a finished game can have a note.
"Statistics" shows how often each player and each commander wins. After the first visit
the app also opens and works without a connection, and it can be put on the home screen.
The button at the bottom of the setup screen says which version is running, and opens the
notes of every version.

Open it on any phone: **https://chrismyrants.github.io/komanda/**.
Anyone with the address can open it.

## On the home screen

Open the address above with a connection first.

- **iPhone**: in Safari, tap Share, then **Add to Home Screen**. You may have to scroll down
  the list to find it. If it offers **Open as Web App**, leave that turned on.
- **Android**: in Chrome, tap More (the three dots), then **Install and create shortcut**,
  then **Install**. Older versions say **Add to home screen** or **Install app** instead.

Then open it once from its icon while there is still a connection, and give it a few
seconds to store its files. From then on it also opens without one.

**On an iPhone, the app on the home screen does not see the games saved in Safari.** The
two keep their data apart. To move the games:

1. In Safari, open "Past games" and tap "Save a copy".
2. In the app on the home screen, open "Past games", tap "Load a copy" and choose that file.

The games stay in Safari too, but new games are only where they were played. So use one of
the two from then on.

A new version is downloaded in the background, and shows at the second opening after it was
published. The app never changes while it is open. The number at the bottom of the setup
screen tells which version is running.

## Documents

- [Requirements](docs/requirements.md): what version 1 does
- [Architecture](docs/architecture.md): how it is built, and why
- [Tasks](docs/tasks.md): the plan and its progress

## First-time setup

You need [Node.js](https://nodejs.org) 22.19 or later in version 22, any version 24,
or 26 and later. Versions 23 and 25 are not supported by the test tools.

```
npm install
npx playwright install chromium
```

The second command downloads the browser used by `npm run test:e2e`.

## Icon

The drawing is `icon/icon.svg`. After changing it, run `node icon/render.ts`, which makes
the pictures in `public/` from it.

## Commands

| Command                  | What it does                                                         |
| ------------------------ | -------------------------------------------------------------------- |
| `npm run dev`            | Starts the app for development and prints its address                |
| `npm run dev:server`     | Builds the local database if needed and starts the server            |
| `npm run migrate:server` | Applies new migrations to the local database                         |
| `npm run build`          | Builds the app for release into `dist/`                              |
| `npm run lint`           | Looks for mistakes and forbidden imports with ESLint                 |
| `npm run format:check`   | Checks the formatting with Prettier                                  |
| `npm run format`         | Fixes the formatting with Prettier                                   |
| `npm run typecheck`      | Checks the types with TypeScript                                     |
| `npm test`               | Runs the logic and server tests once with Vitest                     |
| `npm run test:e2e`       | Builds the app, starts it and runs the browser tests with Playwright |

GitHub runs all the checks above (lint, formatting, types, logic and server tests,
build and browser tests) on every pull request and every push to `main`.

## The server

The server for groups is being built, and only runs on your own computer. The app does not use it
yet. It needs no account and no login:

```
npm run dev:server
```

It prints its address, usually http://localhost:8787. Open `/health` there: `{"ok":true}` means
that the server and its database work. Press `x` or Ctrl+C to stop it. The local database is in
`server/.wrangler/`, which git ignores.

### Its database

The tables are built by migrations: numbered SQL files in `server/migrations/`, each of which runs
once. The database remembers which ones it already has. `npm run dev:server` applies the new ones
before it starts, so there is nothing else to do. To apply them without starting the server:

```
npm run migrate:server
```

`npm test` applies the same files to an empty database in memory, and never touches the local one.

To change the tables, add a file with the next number, such as `0002_games.sql`. Never change a
file that was merged: a database that already ran it would not run it again.

To look into the local database with SQL:

```
WRANGLER_SEND_METRICS=false npx wrangler d1 execute DB --local --config server/wrangler.jsonc --command "SELECT * FROM groups"
```

To start again with an empty database, stop the server, delete `server/.wrangler/` and start it
again. Never add `--remote` to these commands: it means a database on the internet.

### Its menu

Do not press `t` ("start tunnel") in the menu of the running server: by its name, it makes the server reachable from the
internet.

## Publishing

Merging changes nothing online. Publishing is a separate step, and only the owner decides when
it happens. One start does the whole release, also from the browser of a phone:

1. On GitHub, open [Actions > Publish](https://github.com/ChrisMyrants/komanda/actions/workflows/publish.yml).
2. Tap **Run workflow**, leave the branch on `main`, and confirm.
3. Wait until the run is green: about 10 minutes, or up to 30 if GitHub is slow. Then the
   version is online, and it is under
   [Releases](https://github.com/ChrisMyrants/komanda/releases) with its notes.
4. Open the app on the phone with a connection and wait a few seconds. It still shows the old
   version while it downloads the new one. Then close it and open it again, or reload it: now it
   shows the new version. If not, try again 10 minutes later, because GitHub can give out old
   files for that long.

The run has five parts, one after the other. If one fails, the rest does not start:

| Part      | What it does                                                                |
| --------- | --------------------------------------------------------------------------- |
| `version` | Stops if this version was already released from another commit              |
| `checks`  | Runs all the checks above, and keeps the tested build                       |
| `publish` | Puts that build online                                                      |
| `compare` | Compares every file online with the tested build, for up to 12 minutes      |
| `release` | Makes the tag, such as `v1.1.0`, and the release with the notes, if missing |

From any other branch, all parts are skipped.

### When a run fails

Tap the run to see which part is red, and its message. Nothing has to be cleaned up.

- **`version`**: nothing has changed online. The message says that the version is already
  released. Raise it and add its notes, as described below, then start a new run. If the message
  is about something else, such as the connection, just start a new run.
- **`checks`**: nothing has changed online. Fix what the message names, merge it, and start a new
  run. Missing or wrong release notes also stop the run here.
- **`publish`**: usually the old version is still online. Start a new run.
- **`compare`**: the new version may be online, completely or in part, but it has no tag and no
  release. The message names the files. Open the run, then **Re-run jobs > Re-run failed jobs**.
  This compares again and then makes the release. If it fails again, start a new run.
- **`release`**: the new version is online and checked, but its tag or its release is missing.
  Choose **Re-run failed jobs** too. It makes only what is missing. If it fails again, start a new
  run. If the message says that the version is already released, someone made that tag on another
  commit in the meantime: raise the version first.

**Re-run failed jobs** works on the same day, because GitHub keeps the tested build for one day.
Use it only if nothing was published since. Never choose **Re-run all jobs** on an old run: it
would put the old code online again.

A new run from the same commit is always possible. It publishes the same version again and makes
no second release.

### Preparing a version

Every version of the app that goes online has its own number and release notes. Both are prepared
together with the change, before it is merged:

- The number is in `package.json` and `package-lock.json`. The last number goes up for fixes
  (1.0.1), the middle one for something new (1.1.0), and the first one for a big change (2.0.0).
- [The release notes](docs/release-notes.md) need a part for it, at the top. Use only what the app
  can show: `## 1.0.0` for each version, paragraphs, lists with `-`, and `**bold**` text.

The app shows both, and `npm test` fails if they do not belong together.

### Trying the steps on a computer

These commands publish nothing and need no `npm install`. The last one also needs the GitHub
program `gh`, signed in. Never add `--publish` to it: that makes the real tag and release.

```
node release/run.ts check-version
node release/run.ts compare-online dist https://chrismyrants.github.io/komanda/
node release/run.ts make-release
```

The first one stops if the version is already released from another commit. The second one needs a
build in `dist/`. The last one shows the notes as GitHub would get them, and says what is missing.

## Unofficial

komanda is unofficial Fan Content permitted under the
[Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not
approved/endorsed by Wizards. Portions of the materials used are property of Wizards of
the Coast. ©Wizards of the Coast LLC.

## Licence

The code has the [MIT licence](LICENSE). It covers only our own work, nothing that belongs
to Wizards of the Coast.
