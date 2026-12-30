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
| 3.3 | Export and import | review |
| 3.4 | Suggest names and commanders used before; optional note | todo |

## Step 4: Statistics and offline
| ID | Task | Status |
|---|---|---|
| 4.1 | Win rates by player and commander | todo |
| 4.2 | Offline use and home screen install | todo |

## Step 5: Release
| ID | Task | Status |
|---|---|---|
| 5.1 | Confirm the hosting; check the name and Wizards' fan content policy | todo |
| 5.2 | Release started only by the owner | todo |
| 5.3 | Full test, from idea to release, run from a phone | todo |

## Current task

### 3.3: Export and import
Goal: keep a copy of all games in a file, and bring the games back from it, on this phone or
on another one.

Acceptance criteria:
1. The "Past games" page has "Save a copy" and "Load a copy", with a short line that says what
   they are for and that the file contains the names of the players. "Load a copy" is also
   there when the list is empty. "Save a copy" is not offered when there are no games.
2. "Save a copy" downloads one file with every saved game, also the ones that are not finished
   and the ones that cannot be opened, exactly as they are stored. Its name has the date, for
   example `komanda-2026-12-30.json`. The file says that it is from komanda, and has its own
   version number.
3. Saving a copy changes nothing on the device and takes no game from another tab. A change
   that is still being saved when the page opens is not silently missing from the file.
4. "Load a copy" lets people choose a file, adds the games that are not on the device yet, and
   shows them in the list, in the right order, without a reload.
5. A game that is already on the device, by its ID, is never changed, also when the file has
   another version of it. Loading the same file twice adds nothing the second time. A game
   that is twice in the file is added once.
6. Afterwards the app says in plain words how many games were added, how many were already
   there, and how many could not be read. Zero counts are left out where that is clearer.
7. Every game in the file is checked before it is saved, including the type of every event,
   and a draw that has a winner is refused. One bad game does not stop the good ones. Bad
   games, and games from a newer version, are not added.
8. A file that is not from komanda, is damaged, empty, larger than 50 MB or from a newer
   version changes nothing, and the app says which of these is the problem and what to do.
   Nothing in a file can break the page: names are shown as text.
9. The games are added all together or not at all. If the device is full or fails, the app
   says that nothing was added. If the device gives no answer in time, the app does not claim
   either result: it says that it is not known, and that loading the file again is safe.
10. A game that was deleted on this device comes back when it is loaded from a file. After
    that every tab that opens it can save it. A tab that had it open before it was deleted
    still cannot overwrite it.
11. A game that is not finished comes back as "Not finished" and can be continued, with undo.
    Loading a file never changes which game is open.
12. With 300 games of 300 events and the processor slowed down 6 times, saving and loading
    work, the page shows that it is busy, and a second tap does not start it twice. The
    report says how long both take and how large the file is.
13. At 360x640 nothing is cut off or scrolls sideways. Buttons are at least 44x44 px, contrast
    is at least 4.5 to 1, everything works with the keyboard, and the result is announced to
    screen readers. Choosing no file changes nothing and shows no error. The same file can be
    chosen twice in a row.
14. The points for 3.3 in the follow-ups below are solved, including the two about tests in
    `e2e/past.spec.ts`.
15. What worked before still works, and no test is removed or weakened. The database keeps its
    name and version. No new packages. `src/ui/` does not touch IndexedDB or know the format
    of the file. All six check commands pass. The README is true.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Logic tests:
- a. Reading a file: a good one, every problem of criterion 8, and good and bad games mixed.
- b. An unknown type of event, a draw with a winner, and the same game twice in a file.
- c. The words for the result: one game, several, none added, some not readable.
Browser tests, with the real IndexedDB and a real download:
- d. Save a copy, load it in an empty browser: the same games, with the same details.
- e. Load the same file twice. Load it when the device has a longer version of a game.
- f. Delete a game, load it back, continue it, tap and reload.
- g. The tab that had a deleted game open cannot overwrite it after it was loaded back.
- h. A copy with damaged and newer records contains them unchanged, and saving it changes
  nothing in the database.
- i. Files that are refused leave the database as it was. The app works on after them.
- j. Adding fails half way: nothing is added. No answer in time: the message of criterion 9.
- k. Load into an empty list. Choose no file. Choose the same file twice in a row.
- l. The keyboard only, and the layout at 360x640 with the longest messages.

Out of scope: choosing single games, replacing or merging games, automatic copies, reminders,
sharing through other apps, sync, other formats, statistics.

## Small follow-ups

Found in reviews. None blocks other work.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- Import: check the type of every event, because an unknown type makes the totals fail,
  and refuse a draw that has a winner. Do this in 3.3.
- Import: a game that was deleted on the same phone leaves marks in the store `ended-tabs`.
  Importing it again must remove them, or some tabs refuse to save it. Make this a criterion
  of 3.3.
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
  lets the tabs overwrite each other without a message. Closing this gap would make taps
  wait for the database again.
- Deleting a past game: if the phone deletes it but answers after more than 5 seconds, the app
  says that it could not be deleted, although it is gone. The comment in `gameStorage.ts` ("the
  game is still there") is wrong in this case. Very unlikely.
- Past games, only with a slow storage or two tabs: going back while "Continue" waits can still
  mark that game as open; "Continue" on a game that another tab finished shows the result with
  undo; a deletion without an answer is not reported on the setup screen; "Continue" during a
  deletion in the same tab blames another tab. No game is lost.
- Tests in `e2e/past.spec.ts`: "never looks empty" (line 180) cannot fail, and the two versions
  of the test at line 425 fail on a development build, where React loads twice. Fix both in 3.3.
- `src/storage/.gitkeep` is no longer needed. Deleting it needs the owner's approval.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
