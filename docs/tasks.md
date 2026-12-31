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
| 4.2 | Offline use and home screen install | review |

## Step 5: Release
| ID | Task | Status |
|---|---|---|
| 5.1 | Confirm the hosting; check the name and Wizards' fan content policy | todo |
| 5.2 | Release started only by the owner | todo |
| 5.3 | Full test, from idea to release, run from a phone | todo |

## Current task

### 4.2: Offline use and home screen install
Goal: komanda opens and works without a connection, and can be put on the home screen like an app.

Acceptance criteria:

Offline
1. After one complete visit with a connection, the app opens without one, also after the browser
   was closed. "Complete" means that the files were stored, which starts by itself and needs no tap.
2. Offline, everything works as online: a whole game, resuming it after a reload, past games,
   statistics, suggestions, the note, saving and loading a copy.
3. If storing the files fails or the browser cannot do it, the app works as before with a
   connection, and shows no error. It never delays the first page or a save.
4. The app still sends nothing anywhere, and asks for no file outside its own folder.

New versions
5. With a connection, a newly published version is fetched in the background, and is there at the
   latest the second time the app is opened or reloaded after publishing.
6. A new version never reloads or changes a page that is open, so a game is never interrupted.
   Two tabs with different versions do no harm.
7. A stored version is always complete and never a mix of two, also when the connection breaks
   during the download, or the server still gives out an older file. Until the new one is
   complete, the old one keeps working, also offline.
8. Saved games are never touched by this. Old stored files are removed, but only those of this app:
   other sites of the same GitHub account share the storage (decision 18). Names start with
   `komanda`, and only pages in the app's own folder are affected.

Home screen
9. The app has a web manifest and can be installed: name "komanda", its own window without the
   address bar, dark colours, and it opens where the browser version would (decision 20). The
   screen can still be turned.
10. It has an icon of its own, drawn for this app: readable at a small size, not cut off when
    Android makes it round, with a version for iPhone. Nothing in it comes from or resembles
    Wizards of the Coast: no mana symbols, card frames, card backs or logos. Its source is in the
    repository. The browser tab shows it too.
11. In its own window there is no browser button to go back, so every page can be left with a
    button in the app.

Both
12. It works at the root of a site and in the folder `/komanda/`, from the same build.
13. What worked before still works, and no test is removed or weakened. The database is unchanged.
    No new packages. `npm run dev` never shows an old stored version. All six check commands pass,
    and the checks on GitHub should stay clearly under their 10 minutes.
14. The README is true. It says how to install on iPhone and Android, that an app on the home
    screen of an iPhone does not see the games saved in Safari and how to move them with a copy,
    and that a new version shows at the second opening.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Browser tests, on the built app, with the server or the connection really gone:
- a. Visit once, go offline, open again in a new page: play a game to its end, reload in the
  middle, then see it in past games and statistics, and save and load a copy.
- b. A new version is published while a game is open: the page does not change, the new version is
  there at the latest at the second opening, and the game is still there. It then works offline.
- c. A new version whose download breaks, or that gets an older page from the server: the old
  version keeps working offline, and a later try succeeds.
- d. Storing the files is not possible: the app works, without an error.
- e. Stored files with other names, as from another site, are not deleted. Old ones of this app are.
- f. Offline under `/komanda/` and at the root.
- g. The manifest is valid, and every icon in it exists and has the size that it claims.

Added after the first review:
15. Activating one version never damages another that is still downloading, and a version whose
    stored files are incomplete or gone stores them again at a later opening with a connection.
    Until then the app works with a connection. Test h covers both cases.
16. `index.html` with a `#` part opens offline too. A test fails if files are taken from the HTTP
    cache while storing a new version.

Out of scope: a button or hint in the app for installing, a message about a new version, app
stores, notifications, sync, splash screens for each iPhone size, publishing, the final name (5.1).

## Waiting for the owner

- Try on a real phone, which no review can do: saving and reopening a game (3.1), past games and
  the back button or back swipe (3.2), saving and loading a copy (3.3), and the suggestions on
  the last card with the phone keyboard open, and the note (3.4), and the statistics with the back
  swipe (4.1). He confirmed the version of 2.5, and on 31 December 2026 said
  that the version of 4.1 works on his phone, without naming what he tried. Problems with saving come before new tasks.
- The checkpoint after step 2: a real game with the group, and the questions in the follow-ups.
- The repository is public and has no licence. He knows; decide it in step 5.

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
- "New game" keeps who went first in the last game. Ask at the checkpoint whether the choice
  should be cleared.
- Two players at 0 moments apart: a quick "Yes, out" for the first can lead to "Did Marco
  win?" instead of the offer of a draw. Undo fixes it. Ask at the checkpoint.
- Tests: a question about the same player whose reasons change while it is open, and the
  empty space under the last player on the result screen, are not protected by a test. The
  app handles both correctly.
- The checks on GitHub stop after 10 minutes, and took about 6 at the end of step 2. Raise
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
- `src/storage/.gitkeep` is no longer needed. Deleting it needs the owner's approval.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
