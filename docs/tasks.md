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
| 3.2 | List and details of past games | review |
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

### 3.2: List and details of past games
Goal: look back at saved games, and delete one.

Acceptance criteria:
1. A "Past games" button on the setup screen opens a page with all saved games, newest first
   by the time they started. Going back leaves the setup form as it was typed.
2. Each line shows the date and time of the start, the result ("Marco won", "Draw" or "Not
   finished") and the names of the players.
3. Without saved games the page says so. If the games cannot be loaded it says that, in plain
   words, and offers to try again. It never shows an empty list by mistake.
4. A tap on a game opens its details: date, result, standings with commanders and who was out
   or conceded, starting life, who went first, and the full history. Going back returns to
   the same place in the list.
5. A game that is not finished shows its current life totals instead of standings, and offers
   "Continue this game", which opens it like a reload would.
6. "Delete game" is only in the details. It asks first, with the date and the players, and
   deletes only that game. The list then no longer shows it. If deleting fails, the app says
   so and the game stays in the list. A tab that still has the game open cannot bring it back.
7. A damaged game, or one from a newer version, is in the list as "Cannot be opened", with its
   date if that can be read. It does not hide the others. It can be deleted, after a question
   that says that it cannot be opened now.
8. A finished game cannot be changed from here: there is no undo and no life button.
9. Reading never changes a saved game, and never takes it from another tab.
10. With 300 saved games of 300 events the list appears in under 1 second with the processor
    slowed down 6 times, and scrolls without trouble.
11. The back button of the phone goes from the details to the list, and from the list to the
    setup screen, instead of leaving the app. During a game it works as before.
12. At 360x640, with 6 players, two commanders and names of 30 characters, nothing scrolls
    sideways and nothing is cut off. Buttons are at least 44x44 px, contrast is at least 4.5
    to 1, everything has a label, works with the keyboard, and a new page takes the focus.
13. The two points about a stuck storage in the follow-ups below are solved.
14. What worked before still works, and no test is removed or weakened. No new packages. No
    rule or calculation is repeated in `src/ui/`. All six check commands pass.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
- a. Logic: what a line shows, for a win, a draw, a game that is not finished and a record
  that cannot be read; the order.
Browser tests, with the real IndexedDB:
- b. Play and end two games, then find both in the list, in order, with the right details.
- c. No games, and games that cannot be loaded, then can.
- d. Details of a draw, and of a game with players out, conceded and shared places.
- e. A game that is not finished: details, continue, and go on with undo.
- f. Delete: no, yes, and after a reload. The other games stay. Deleting that fails.
- g. Delete a game that another tab has open: a change there does not bring it back.
- h. Damaged and newer records between good ones: shown, unchanged by reading, deleted.
- i. The form on the setup screen after going to the list and back.
- j. The back button of the browser on every page, also after deleting.
- k. The keyboard only: list, details, history, delete, back.
- l. 6 players, two commanders and long names, on both pages.
- m. The two tests named in the follow-ups: a late answer never leaves or changes the game on
  the screen, and "opened in another tab" stays after a later failure.

Out of scope: statistics, search and filters, changing a finished game, export and import,
the note, suggested names.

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
- Tests, for 3.2, which changes the same code: a late answer about an old game must not leave
  or change the game on the screen (`showOnSetup` in `App.tsx`), and "opened in another tab"
  must stay after a later failure (`report` in `gameSaver.ts`). The app does both correctly.
- Only while the storage is stuck: the message about a game that could not be deleted offers
  "Reload" also when the result of an earlier game is not saved yet, and says that a game
  that was never saved opens again. Look at both in 3.2.
- `src/storage/.gitkeep` is no longer needed. Deleting it needs the owner's approval.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
