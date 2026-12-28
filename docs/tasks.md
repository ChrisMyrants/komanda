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
| 2.5 | End of game screen | review |

**Checkpoint:** the owner plays a real game before step 3 begins.

## Step 3: Saving
| ID | Task | Status |
|---|---|---|
| 3.1 | Storage on the device, resume a game | todo |
| 3.2 | List and details of past games | todo |
| 3.3 | Export and import | todo |

## Step 4: Statistics and offline
| ID | Task | Status |
|---|---|---|
| 4.1 | Win rates by player and commander | todo |
| 4.2 | Offline use and home screen install | todo |

## Step 5: Release
| ID | Task | Status |
|---|---|---|
| 5.1 | Choose hosting; check the name and Wizards' fan content policy | todo |
| 5.2 | Release started only by the owner | todo |
| 5.3 | Full test, from idea to release, run from a phone | todo |

## Current task

### 2.5: End of game screen
Goal: end a game with a winner or a draw, and show the final standings.

Acceptance criteria:
1. When one player is left, the app asks "Did Marco win?", with "Yes" and "Keep playing". It
   uses the suggested winner of `src/game/`. After "Keep playing" it does not ask again
   until another player has come back into the game and gone out.
2. "End game" replaces "Leave" in the bar. It opens a panel with one button for each player
   still in the game to win, "Draw", "Leave without a result" and "Back to the game".
   Players who are out are not offered.
3. Choosing a winner or a draw ends the game at once. "Leave without a result" asks for
   confirmation, as "Leave" did, and goes back to the setup screen with everything filled in.
4. When every player still in the game is at a limit, the question "Is Anna out?" also
   offers "Draw", which ends the game as a draw. Otherwise it does not.
5. After the end, a result screen replaces the game screen. It says who won, or that it is a
   draw, and lists all players by place, with name, commanders, and whether they were out or
   conceded. Shared places show the same number. The places come from `calculateStandings`.
6. The result screen has "Undo", "History" and "New game". Undo goes back to the running
   game as it was, says what was undone, and does not ask at once whether the last player won.
7. "New game" asks for confirmation, because the result is not saved yet. Yes goes to the
   setup screen with the same players, commanders and starting life. The next game has
   nothing left from the old one.
8. Waiting taps are added before the game ends, also when that brings a player to a limit.
9. The screen is allowed to turn off once the game has ended, and stays on again after undo.
10. Opening or closing a page, panel or question, and a question that changes, ignores taps
    for half a second. This includes a second question about the same player.
11. All changes go through `addEvent` and `undoLastEvent`. No rule is repeated in `src/ui/`.
12. At 360x640 with 6 players, two commanders each and names of 30 characters, nothing
    scrolls sideways and nothing is cut off. It is visible when there is more below. Buttons
    are at least 44x44 px, contrast is at least 4.5 to 1, and everything has a label and
    works with the keyboard. A new page or panel takes the focus.
13. What worked before still works, and no test is removed or weakened, except that tests of
    "Leave" go through "End game". All six commands in `README.md` that check the project pass.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Logic tests:
- a. When to ask about the winner: one left, "Keep playing", undo of the last elimination
  and out again, undo of the end.
- b. When a draw is offered: all players left at a limit, all but one, and one player left.
Browser tests, on the phone screen:
- c. A full 4-player game from setup to the result, through eliminations and a concession,
  with the right places.
- d. "Did Marco win?" with yes, and with "Keep playing".
- e. End early with a winner, with players still in, who share a place.
- f. End early as a draw. Players who are out are not offered as winners.
- g. Two players left, both at 0: a draw from the question. Not offered when only one of
  them is at a limit.
- h. "Leave without a result": no and yes. "Back to the game" changes nothing.
- i. Undo from the result screen after a confirmed winner, an early winner and a draw, and
  then ending the game in another way.
- j. History from the result screen, with the end of the game in it.
- k. "New game": no and yes, and a second game that starts clean.
- l. Taps that are waiting when the game ends are in the final history.
- m. The screen may turn off after the end, and stays on again after undo.
- n. A second tap right after the end, after undo and after each question does nothing.
- o. 6 players with two commanders and long names on the result screen and in the panel.
- p. The keyboard only: end a game, undo, and start a new one.

Out of scope: saving, the note, statistics, sharing the result, sharing a place between
players who went out together, sounds, animations and new packages.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- Import: check the type of every event, because an unknown type makes the totals fail,
  and refuse a draw that has a winner. Do this in 3.3.
- The optional note at the end of a game comes with saving, because it would be lost until
  then. Add it in 3.1 or 3.2, and decide there where it is kept.
- Player IDs are made per form, so the same person has a different ID in every setup.
  Decide in 3.1 how to recognise people across games.
- Setup screen: with text enlarged to 150%, the page scrolls sideways a little at 360 px.
  Check it on a phone that uses larger text, at the checkpoint after step 2.
- Which suggestions were put aside with "Keep playing" is not part of the saved game. Decide
  in 3.1 whether a resumed game should remember it.
- "Concede" is close to the poison buttons and acts at once. Ask at the checkpoint after
  step 2 whether anyone hit it by accident.
- Undoing "Yes, out" asks the same question again at once. Ask at the checkpoint whether that
  is annoying.
- Suggesting names and commanders used before needs saved data. Add it to the setup screen
  with 3.1.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
