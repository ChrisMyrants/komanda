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
| 3.1 | Storage on the device, resume a game | review |
| 3.2 | List and details of past games | todo |
| 3.3 | Export and import | todo |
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

### 3.1: Storage on the device, resume a game
Goal: closing or reloading the app loses nothing.

Acceptance criteria:
1. Every change of a game is saved on the device at once, including taps that still wait to
   be grouped. After a reload at any moment, no confirmed tap is missing or counted twice.
2. Opening the app goes straight back to the game that was open, running or ended, with the
   same totals, history and players out. Undo still works. An answer "Keep playing" is
   remembered, so the same question does not come back.
3. Without an open game the setup screen appears. It never flashes before a saved game, and
   no page takes taps before loading has finished.
4. Ended games stay saved after "New game". It no longer asks for confirmation, because
   nothing is lost. The setup screen has the same players filled in, also after a reload of
   the result screen.
5. "Leave without a result" still asks, says that the game will be deleted, and deletes
   only that game.
6. If saving or loading is not possible, the app says so in plain words, a game can still be
   played, and nothing saved is deleted. It tries to save again at the next change.
   A save that gets no answer within about 5 seconds counts as not possible. The message goes
   away only when the newest state is saved.
7. Every saved game has a version number. A saved game that is damaged, or made by a newer
   version, does not stop the app, is not changed, and the app says that it could not be opened.
8. The tab that opened a game last owns it. An older tab with the same game never overwrites
   it or deletes it: at its next change it says that the game was opened in another tab, and
   offers to reload. Everything it saved before that is kept.
9. The app asks the browser to keep its data (`navigator.storage.persist`) when a game
   starts, and works the same if that is refused or missing.
10. `src/storage/` has an interface and its IndexedDB version, with no game rules. The
    database name starts with `komanda`. `src/ui/` cannot use IndexedDB, and lint enforces it.
11. With 500 events and the processor slowed down 6 times, a tap still shows in under 100 ms.
12. New messages meet the same rules for size, contrast, labels and keyboard as the rest.
    At 360x640 with 6 players nothing is cut off.
13. What worked before still works. No test is removed or weakened, except those for the
    confirmation of "New game". No new packages. All six check commands pass.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Logic tests, without IndexedDB:
- a. Turning a saved record into a game: good, damaged, newer version.
- b. What is saved while taps wait, and that a restored state asks no question again.
Browser tests, with the real IndexedDB:
- c. Reload in the middle of a 4-player game with life, damage, poison and a player out:
  totals, history and undo.
- d. Reload right after a tap, before the group is finished: once, not lost, not doubled.
  Also when the first change after opening a saved game is two taps at the same time.
- e. Reload with a question open, and after "Keep playing", for a player and for the winner.
- f. Reload on the result screen, then undo, and then "New game" with the players filled in.
- g. Two games in a row: both are saved, and the second starts clean.
- h. "Leave without a result": no, and yes. After yes and a reload the setup screen appears,
  and an earlier ended game is still saved.
- i. Storage missing, a save that fails and later works, and a save that gets no answer and
  later gets one.
- j. A damaged record and one from a newer version: the app opens and the record is unchanged.
- k. The same game in two tabs: the newer one saves, the older one says so and changes nothing.
- m. A late save of a game that was closed does not change which game is open.
- l. A slow start: no setup screen and no taps before loading has finished.

Out of scope: the list of past games, export and import, suggested names, the note, saving a
half-filled setup form, offline use.

## Small follow-ups

Found in reviews. None blocks other work.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- Import: check the type of every event, because an unknown type makes the totals fail,
  and refuse a draw that has a winner. Do this in 3.3.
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

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
