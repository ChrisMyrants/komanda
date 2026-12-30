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
