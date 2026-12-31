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

You need [Node.js](https://nodejs.org) 22.18 or later in version 22, any version 24,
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

## Publishing

If the app has changed, it first needs a new number and notes: see "Making a release" below.

Merging changes nothing online. Publishing is a separate step, started by hand, and it
also works from the browser of a phone:

1. On GitHub, open [Actions > Publish](https://github.com/ChrisMyrants/komanda/actions/workflows/publish.yml).
2. Tap **Run workflow**, leave the branch on `main`, and confirm.
3. When the run is green, open the app on the phone with a connection and wait a few
   seconds. It still shows the old version while it downloads the new one. Then close it
   and open it again, or reload it: now it shows the new version.

The run repeats all the checks and publishes only if they pass. From any other branch
it is skipped. To publish again, start a new run instead of repeating an old one,
because an old run publishes the old code.

## Making a release

Every version of the app that goes online has its own number and release notes. Only the owner
decides when that happens. These are the steps, with version 1.0.0 as the example:

1. Before publishing, check on `main` that `package.json` has the new number, and that
   [the release notes](docs/release-notes.md) have a part for it. Both are prepared together
   with the change. The last number goes up for fixes (1.0.1), the middle one for something
   new (1.1.0), and the first one for a big change (2.0.0). The app shows both, and
   `npm test` fails if they do not belong together. In the notes, use only what the app can
   show: `## 1.0.0` for each version, paragraphs, lists with `-`, and `**bold**` text.
2. Publish `main` as described above, and check the app online.
3. On GitHub, open [a new release](https://github.com/ChrisMyrants/komanda/releases/new).
   Under **Choose a tag**, type `v1.0.0` and create it. Leave **Target** on `main`. Copy the
   notes of this version from the release notes, and publish the release.

Merge nothing into `main` between steps 2 and 3: the tag must name the code that is online. If
it happened anyway, publish again first.

## Unofficial

komanda is unofficial Fan Content permitted under the
[Fan Content Policy](https://company.wizards.com/en/legal/fancontentpolicy). Not
approved/endorsed by Wizards. Portions of the materials used are property of Wizards of
the Coast. ©Wizards of the Coast LLC.

## Licence

The code has the [MIT licence](LICENSE). It covers only our own work, nothing that belongs
to Wizards of the Coast.
