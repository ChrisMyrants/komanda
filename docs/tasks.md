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
| 5.3 | Full test, from idea to release, run from a phone | review |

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

## Current task

Version 1.1.0 was released by hand on 1 January 2027, with the notes of `docs/release-notes.md`.

Task 6.2 was merged on 1 January 2027. Its first real run on GitHub is part of 5.3.

### 5.3: Full test, from idea to release, run from a phone
Goal: one small change goes the whole way to a release, and the owner needs only a phone for his part.

The change, chosen by the owner on 1 January 2027: nobody goes first until someone is chosen. Before,
"New game" kept the choice of the last game, and a new setup had Player 1, which was easy to miss.

Acceptance criteria for the change:
1. On the setup screen nobody is chosen at the start: for the very first game, after "New game", and
   after leaving a game. Names, commanders and starting life are kept as before.
2. The line under "Random first" says that nobody is chosen yet, and after a choice
   "Player 2 goes first", as today. A screen reader hears the change.
3. A choice is made as today: on the card of a player, or with "Random first". It can be changed.
4. "Start game" without a choice starts no game. It shows a message that says what to do, in view and
   also for a screen reader. Other problems are shown at the same time, and the page goes to the
   first one in page order. The message goes away once someone is chosen.
5. If the chosen player is removed, nobody is chosen. Removing another player keeps the choice.
6. A game always has someone who goes first, as today. Saved games, copies and a game that is open
   during the update work as before. The database does not change.
7. At 360x640 nothing scrolls sideways, and touch areas are as large as the others.
8. The version is 1.1.1 in `package.json` and the lock file, with notes in plain words in
   `docs/release-notes.md`.
9. Logic and browser tests cover 1 to 6. Tests that relied on Player 1 being chosen now make the
   choice, and check no less than before. All six check commands pass. No new packages.

The review approved the change on 1 January 2027. What remains are the steps of the owner.

Steps of the owner, on the phone only:
1. Approve the merge in the conversation. He did this before the review, for green checks.
2. On GitHub, start "Publish" on `main`, as the README describes, and wait until it is green.
3. Find the release 1.1.1 with its notes under "Releases".
4. Open the app, then open it again: the version is 1.1.1. Start a game without a choice, then with one.
5. Say which step was unclear or did not work on the phone.

5.3 is done when these steps worked, or when each problem is written down as a task. Luke watches the
run, above all `compare` and `release`, and checks the tag, the release and the files online.

Out of scope: other changes to the setup screen, `.github/`, `release/`, the other follow-ups.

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
- The checks on GitHub stop after 10 minutes, and took about 7 at the end of step 5. Raise
  the limit or make them faster when they get close to it.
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
- `src/storage/.gitkeep` is no longer needed. Deleting it needs the owner's approval.
- Publishing, found in the review of 6.2. The first real run comes with the next version: watch
  `compare` and `release`, which could not be tried on GitHub.
  - In the job `release`, GitHub's own `checkout` and `setup-node` also get the token, as their
    default. The comment in `publish.yml` says that only one step gets it: correct it.
  - No test fails if `release/version.ts` would accept text after the version, such as `1.1.0-beta`.
  - `release/node.d.ts` declares `process` for the whole project, so the type check no longer
    notices it in the code of the app, where it would crash.
  - A file name with `#` or `%` would always fail the comparison online. There is none today.
- Setup screen, found in the review of 5.3, all minor:
  - At the very end of the page, a quick double tap on "Random first" while the message is shown can
    hit "+ Partner" or a field, because the page gets shorter. Nothing typed is lost.
  - The message can push "Start game" below the screen, if it stood at the bottom edge.
  - `expectNobodyGoesFirst` in `e2e/setupPage.ts` counts once without waiting, so a new test that
    calls it right after opening the page fails.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
