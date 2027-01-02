# Tasks

Luke keeps this file up to date.
Status: `todo`, `doing`, `review`, `done`.

## Step 0: Foundations
| ID | Task | Status |
|---|---|---|
| 0.1 | Project documents and agent files | done |
| 0.2 | Permission rules | done |
| 0.3 | App skeleton with lint, tests and build | done |
| 0.4 | Private GitHub repository | done |
| 0.5 | Automatic checks on GitHub | done |

## Step 1: Game logic
| ID | Task | Status |
|---|---|---|
| 1.1 | Players, commanders and life changes as events | done |
| 1.2 | Commander damage and poison | done |
| 1.3 | Undo and event history | done |
| 1.4 | Elimination suggestions, conceding, end of game | done |

## Step 2: Playable game
| ID | Task | Status |
|---|---|---|
| 2.1 | Design of the setup and game screens | done |
| 2.2 | Setup screen | done |
| 2.3 | Game screen: life, undo, history | done |
| 2.4 | Commander damage, poison, elimination | done |
| 2.5 | End of game screen | done |
| 2.6 | Test version on GitHub Pages | done |

**Checkpoint:** the owner plays a real game with the group. He tried the test version on his
phone and chose to start step 3 before that game, so the checkpoint questions below stay open.

## Step 3: Saving
| ID | Task | Status |
|---|---|---|
| 3.1 | Storage on the device, resume a game | done |
| 3.2 | List and details of past games | done |
| 3.3 | Export and import | done |
| 3.4 | Suggest names and commanders used before; optional note | done |

## Step 4: Statistics and offline
| ID | Task | Status |
|---|---|---|
| 4.1 | Win rates by player and commander | done |
| 4.2 | Offline use and home screen install | done |

## Step 5: Release
| ID | Task | Status |
|---|---|---|
| 5.1 | Confirm the hosting; check the name and Wizards' fan content policy | done |
| 5.2 | Release started only by the owner | done |
| 5.3 | Full test, from idea to release, run from a phone | done |

Version 1.0.0 was released on 31 December 2026. The owner chose to release before the real game
night that `docs/requirements.md` asks for. That game is still open, and fixes from it get a
version of their own.

## Step 6: Version and release notes, after the release of 1.0.0
| ID | Task | Status |
|---|---|---|
| 6.1 | Show the version in the app, with the notes of every release | done |
| 6.2 | Publishing checks the version and its notes, and makes the release on GitHub | done |

The owner asked for this on 31 December 2026. The plan, to be agreed when each task starts:
- 6.1: the setup screen shows the version that is running, also offline. A tap opens a page with
  the notes of all releases, the newest first, starting with 1.0.0. The number and the notes are
  each written in one place only, and a check fails if a version has no notes. It becomes 1.1.0.
- 6.2: publishing stops if the version was released before or has no notes. After publishing, it
  makes the tag and the release on GitHub, with the same notes as in the app. Decision 32 asks for
  a check of the app online before the tag: keep that check, or change the decision. Until then,
  Luke does this by hand.

## Step 7: Fixes after 1.1.1
| ID | Task | Status |
|---|---|---|
| 7.1 | The setup page stays still when the message about who goes first comes or goes | done |
| 7.2 | Delete the empty file `src/storage/.gitkeep`, approved by the owner. The app stays the same | done |

## Step 8: Shared history for a group
The plan is in `docs/backend.md`. Each task gets its acceptance criteria when it starts.

| ID | Task | Status |
|---|---|---|
| 8.1 | Settle the last questions, and fix the details of the API | done |
| 8.2a | Wrangler and an empty server, only on the owner's computer, with tests | done |
| 8.2b | Groups in the API and the database, only on the owner's computer, with tests | done |
| 8.2c | Games in the API and the database, only on the owner's computer, with tests | done |
| 8.3a | Mock-up of the group screens, for the owner to judge | doing |
| 8.3b | Make, join and leave a group | todo |
| 8.4 | Send finished games, their changes and deletions, also after being offline | todo |
| 8.5 | Show the group's games in the history and the statistics | todo |
| 8.6 | Put the server online, with limits against misuse, and release the app | todo |

- Carl builds 8.2a to 8.2c and the server part of 8.6. Mat builds 8.3a to 8.5 and the app part of 8.6.
- In 8.3b, cases from the reviews of 8.3a that no screen shows:
  - Leaving is not a request to the server. The app forgets the phone key (answer 13), and makes a new
    one for the next group, also when it is the same group again.
  - Another phone took over: the old one gets 403, and must say so and change its page.
  - A link is opened while the phone is already in a group, or during a game.
  - Waiting for the server, an answer that got lost, and 429, 5xx and 409. For 409, make new keys
    before any code is shown.
  - The app is closed before the recovery code is kept: show it again until "Done".
  - The recovery code is pasted into "Join a group", or the whole copied text into either field.
  - No older games: no question and no box. One game needs its own wording.
  - A phone joins the same group again: games that it sent before are in the group already, so they do
    not count as older games.
  - The group is deleted while a page or question about it is open, or during a game.
  - The browser refuses to copy, paste or share, or cannot do it.
  - Test data: the last character of a code is one of only 16. The codes of the mock-up are not valid.
  - Do not copy two things from the mock-up: where the focus goes after a question, and the jump to
    the top after a tap.
- In 8.4: decide what happens to games that wait to be sent when someone leaves. After joining again,
  the server answers 403 for games that this phone sent before. They are in the group already, so
  this is not an error for the people who use the app.
- In 8.4: the server knows the version of the saved records as a number of its own, in
  `server/src/sentGame.ts`. No test notices if it differs from `RECORD_VERSION` of the app.
- In 8.5: the server also accepts games of more than 5000 events, if they fit in 1.5 MB.
- In 8.6: check whether Cloudflare's own logs store the headers with the keys. Limit what someone
  without a key can send: today the server reads any body to its end before it checks the keys, and a
  body that never ends keeps its connection open. Measure the computing time of the longest game and
  of a full answer on Cloudflare, and make the answers smaller if needed.
- Before 8.4: the real game night, because sending builds on saving.
- Before 8.6: the owner approves the hosting and signs up himself.
- Until 8.6, a version that goes online must not show anything about groups.

## Current task

The game night with the group is still open. Problems with saving come first.

### 8.3a: Mock-up of the group screens
Goal: the owner can try the group screens on his phone before they are built.

Agreed with the owner on 2 January 2027: a "Group" button on the setup screen opens a page of its own,
people are invited with a link or the code, and there is no QR code for now.

Acceptance criteria:
1. `docs/design/groups.html` is one file that works without a connection and loads nothing from
   elsewhere. Nothing is saved or sent, and the page says that it is a mock-up.
2. It looks like the app: the same colours, letters, buttons and sizes.
3. These screens can be reached by tapping, as in the app:
   - the setup screen with the "Group" button, without and with a group;
   - no group: what is shared (names, commanders, games and notes), "Make a group", "Join a group";
   - after making one: the recovery code, what it is for, and a way to copy it;
   - inviting: share the link, or copy the code;
   - joining with a pasted code, and the question whether to send the older games, too;
   - a link that was opened: join here, or copy the code for the app on the home screen, because on
     an iPhone the two do not share their data;
   - in a group: "Invite" and "Leave group", and "Delete group" only for the phone that made it;
   - taking over a group with the recovery code;
   - the questions before leaving and deleting, which say what happens to which games. The maker who
     leaves is told that the recovery code is then the only way to manage the group.
4. A list outside the drawn phone jumps to every screen, and to these messages: no connection, a wrong
   code, and a group that was deleted.
5. At 360 and 390 px wide, nothing scrolls sideways. Buttons are at least 44 px high, and the text has
   the contrast of WCAG AA.
6. The texts are in plain English, and only promise what `docs/backend.md` says.
7. The app is unchanged: no file outside `docs/design/` changes.

Out of scope: code for the app, talking to the server, and the group's games in the history (8.5).

The branch `preview/group-mockup` on GitHub holds only pictures for the owner's phone. It is never
merged, and can be deleted with his approval when 8.3a is done.

## Waiting for the owner

- Try on a real phone, which no review can do: saving and reopening a game (3.1), past games and
  the back button or back swipe (3.2), saving and loading a copy (3.3), and the suggestions on
  the last card with the phone keyboard open, and the note (3.4), and the statistics with the back
  swipe (4.1). He confirmed the version of 2.5, and on 31 December 2026 said
  that the version of 4.1 works on his phone, without naming what he tried. Problems with saving come before new tasks.
- He said on 31 December 2026 that the version of 4.2 works on his phone, without naming the phone
  or what he tried. If it is an iPhone, "Save a copy" inside the installed app matters most: it is
  the only way to keep a backup.
- The checkpoint after step 2: a real game with the group, and the questions in the follow-ups.

## Small follow-ups

Found in reviews. None blocks other work.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- Setup screen: with text enlarged to 150%, the page scrolls sideways a little at 360 px.
  Check it on a phone that uses larger text, at the checkpoint after step 2.
- "Concede" is close to the poison buttons and acts at once. Ask at the checkpoint after
  step 2 whether anyone hit it by accident.
- Undoing "Yes, out" asks the same question again at once. Ask at the checkpoint whether that
  is annoying.
- Two players at 0 moments apart: a quick "Yes, out" for the first can lead to "Did Marco
  win?" instead of the offer of a draw. Undo fixes it. Ask at the checkpoint.
- Tests: a question about the same player whose reasons change while it is open, and the
  empty space under the last player on the result screen, are not protected by a test. The
  app handles both correctly.
- The checks on GitHub took 7 to 9 minutes on 1 January 2027. Task 7.1 raised the limit to
  15. Making them faster is still open.
- Accepted by the owner: with the same game open in two tabs, clearing the data of the browser
  lets the tabs overwrite each other without a message. The same happens when a copy is
  loaded after clearing the data while an old tab still has one of its games open. Closing
  this gap would make taps wait for the database again.
- Deleting a past game: if the phone deletes it but answers after more than 5 seconds, the app
  says that it could not be deleted, although it is gone. Very unlikely.
- Past games, only with a slow storage or two tabs: going back while "Continue" waits can still
  mark that game as open; "Continue" on a game that another tab finished shows the result with
  undo; a deletion without an answer is not reported on the setup screen; "Continue" during a
  deletion in the same tab blames another tab. No game is lost.
- Past games: a game that is deleted while the list is still loading can show up again until
  the list is loaded the next time. It is really deleted. Look at `usePastGames.ts`.
- Copies: a quick double tap on "Save a copy" can download the same file twice. Saving does not
  warn when the file is over 50 MB, which is over 1000 long games, and could not be loaded. A
  file in a cloud that never arrives leaves "Loading the copy…" until a reload.
- Suggestions, all minor: typing "o" does not find "Ø"; names added or deleted in another tab
  are noticed when the setup screen opens again; a tap within half a second after choosing a
  suggestion is ignored; if the storage never answers about the last game there are none.
- Another tab that looks for names can make a save wait for a few milliseconds. A page closed in
  just that moment loses its last tap. Measured in 3.4, very unlikely, see decision 24.
- Tests, for 3.4: nothing fails if the search for names stops in `useEffect` instead of
  `useLayoutEffect`, if names are not loaded again when a copy finishes on the setup screen, or
  if the bar with the message about saving no longer sticks to the bottom of the result screen.
- With a phone keyboard open, the message about saving may be behind it on the result screen.
- Statistics: a result that could not be saved is missing there without a message. Only the setup
  screen warns about it.
- Tests, for 4.1: nothing in `statistics.spec.ts` fails if leaving the details of a game after a
  reload goes back one step instead of two. The app does it correctly.
- The limit of 5 seconds for an answer is in both `usePastGames.ts` and `database.ts`. Change both.
- Offline, very unlikely: if a stored file was lost and the server accepts the connection but
  never answers, the app stays blank until it does. Without any connection it opens if a complete
  version is stored. A time limit in `answer()` in `src/serviceWorker.ts` would fix it.
- Offline: a repair that hangs can delay a new version, by 5 minutes in Chromium. No action planned.
- Tests, for 4.2: nothing fails if a repair starts while a newer version is on its way, or if an
  older complete version is not used without a connection. The app does both correctly.
- `/komanda` without the last slash does not open offline, because it is outside the app's folder.
- Tests, for 5.1: nothing fails if the note about Wizards gets too little contrast, or if on a wide
  screen the touch area of its link overlaps "Start game". The app is correct in both.
- The link in the note was not tried on a real phone, above all from the installed app.
- After a reload on the past games, statistics or release notes, a tap that opens a page in
  the very first moment can show the page that was reloaded instead. Seen only with an artificial delay, also in 1.0.0.
- Publishing, found in the review of 6.2:
  - In the job `release`, GitHub's own `checkout` and `setup-node` also get the token, as their
    default. The comment in `publish.yml` says that only one step gets it: correct it.
  - No test fails if `release/version.ts` would accept text after the version, such as `1.1.0-beta`.
  - `release/node.d.ts` declares `process` for the whole project, so the type check no longer
    notices it in the code of the app, where it would crash.
  - A file name with `#` or `%` would always fail the comparison online. There is none today.
- Tests, found in the review of 5.3: `expectNobodyGoesFirst` in `e2e/setupPage.ts` counts once without
  waiting, so a new test that calls it right after opening the page fails.
- Tests, found in the review of 7.1: nothing fails if the invisible copy of the message in
  `.who-goes-first::after` becomes visible or loses its bold text, or if the message no longer
  covers the whole box. The app is correct today.

- On some phones, a strip of about one pixel of the list shows below the bottom panel, for example on
  the past games, mostly when a message is visible. Cosmetic. The mock-up of 8.3a hides it with a shadow.
- Server, found in the review of 8.2a:
  - `npm audit` shows 3 high findings, all from `ws`, which comes with Wrangler. They can stop the local
    server, and are not in the app. Wait for a new Wrangler: `npm audit fix --force` would install an
    old one.
  - Two unusual imports from `server/` get past the lint in files directly in `src/`:
    `import()` with backticks, and `import.meta.glob`. Nobody writes them by accident.
  - The comment in `types/node/index.d.ts` says that it keeps `process` out of the app. It does not,
    because of `release/node.d.ts`: see "Publishing" above.

- Tests of the server, found in the reviews of 8.2b and 8.2c. The code is correct in all of them. Add
  them with the next task for the server, 8.6 at the latest. Nothing fails if:
  - making a group or changing its maker runs without a transaction. Then a request that worked
    could be reported as refused;
  - `getChanges` reads the games before the group and without a transaction. Then phones miss changes;
  - the maker of another group, who knows this group's code, could delete its games;
  - an amount such as `1e999` is accepted, and stored as `null`;
  - `hasGameShape` is replaced by a much weaker check, because no test sends a damaged player.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
