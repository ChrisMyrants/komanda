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
| 2.3 | Game screen: life, undo, history | review |
| 2.4 | Commander damage, poison, elimination | todo |
| 2.5 | End of game screen | todo |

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

### 2.3: Game screen: life, undo, history
Goal: play a game on a phone that lies flat on the table, with life totals, undo and history.

Acceptance criteria:
Setup screen, first:
1. "x" removes a player at once when nothing is typed for them. When a name or a commander
   is typed, the app asks first, with the player's name or number in the question. Saying
   no changes nothing.
2. A starting life of six digits is readable in full in its field.
3. A repeated tap on "Start game" that lands on a disabled button leaves the focus on the
   first problem.
Game screen:
4. "Start game" opens the game screen, which replaces the simple page. Its layout follows
   option A in `docs/design/mockup.html` for 2 to 6 players: each area faces its player,
   with name, life, minus and plus, in the colours of the setup screen. The area of the
   player who goes first says so.
5. In portrait from 360x640 up, everything fits without scrolling, also with names of 30
   characters and life from -999 to 9999. Long names may be shortened on screen, but not
   for screen readers. In landscape every control can still be reached.
6. The minus half lowers life by 1, the plus half raises it by 1, and the new total shows at
   once. Fast tapping loses no tap and does not zoom the page. Two fingers can still zoom.
7. Taps on one player become one event, added 1.5 seconds after the last of them. Until
   then the sum, such as "-7", is shown in that player's area. Taps on different players
   are grouped separately, also when they happen at the same time. A sum of 0 adds nothing.
8. Undo takes back the last change of the whole game, and says which one, such as "Undone:
   Anna loses 7". Taps that are still waiting are added first, in the order of each
   player's last tap, so undo takes back the latest. With nothing to undo it is disabled.
9. History opens a panel with all changes, newest first, such as "Anna loses 3, now at 37",
   and a message when there are none. Waiting taps are added first. The words for the other
   types of event exist too, so that 2.4 and 2.5 only have to add the controls.
10. "Leave" asks for confirmation, because the game is not saved yet. Yes goes back to the
    setup screen with everything still filled in. No keeps the game as it was.
11. The screen stays on during a game where the browser allows it, and again after coming
    back to the app. Where it is not allowed, the game works the same, without errors. It is
    released when the game is left.
12. All changes go through `addEvent` and `undoLastEvent`, and all totals come from
    `src/game/`. The screen keeps no life totals of its own, apart from the waiting taps.
13. Opening a page or panel, or closing it, ignores taps for half a second as in 2.2.
14. The history is calculated only when it is open. With 6 players and 500 events, and the
    processor slowed down 6 times, a tap on life shows within 100 ms and the history opens
    within 1 second.
15. Every control has a label for screen readers with the player's name, works with the
    keyboard, is at least 44x44 px, and text has a contrast of at least 4.5 to 1. Panels and
    questions take the focus, close with Escape, and give the focus back.
16. What worked before still works, and none of the tests is removed or weakened, except
    that tests of the simple page move to the game screen. All six commands in `README.md`
    that check the project pass.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Logic tests:
- a. Grouping of taps: one player, two players at the same time, a sum of 0, and the order
  in which waiting taps are added.
- b. The words for each of the six types of event, with gain and loss, and a win and a draw.
Browser tests, on the phone screen:
- c. Removing an empty player, a player with only a name, one with only a commander; yes and no.
- d. Six digits of starting life fit in the field.
- e. A repeated tap that lands on the disabled "+ Add player" keeps the focus.
- f. For 2, 3, 4, 5 and 6 players: every area shows the right name and life, turned the
  right way, inside the screen and not overlapping another.
- g. Seven fast taps show the total and "-7" at once, and become one change in the history.
- h. Taps on two players at the same time become two changes. Plus and then minus becomes none.
- i. Undo: after a finished change, with waiting taps, several times, down to disabled, and
  the message that says what was undone.
- j. History: empty, order, words and totals, and waiting taps included.
- k. Leave: no and yes.
- l. Keeping the screen on: asked for at the start, asked again after coming back, released
  on leaving, and no error when it is missing or refused. A stand-in for the browser feature
  is enough.
- m. No scrolling in portrait with 6 players, long names and life of -999 and 9999.
- n. A second tap right after opening the game, and right after closing the history, does
  nothing.
- o. A game with the keyboard only: change life, undo, history, Escape, leave.

Out of scope: controls for commander damage, poison and elimination, end of game, saving,
holding a button to change life faster, sounds and new packages.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- Import: check the type of every event, because an unknown type makes the totals fail,
  and refuse a draw that has a winner. Do this in 3.3.
- Elimination suggestions stay as long as their reason does. The game screen needs a way
  to put one aside when a card keeps the player in the game. Do this in 2.4.
- Two players who go out at the same moment, with others still in, get different places
  in the order of the taps. Ask the owner in 2.4 whether they should share a place.
- The optional note at the end of a game is not part of the game logic yet. Decide in 2.5
  where it is kept.
- Player IDs are made per form, so the same person has a different ID in every setup.
  Decide in 3.1 how to recognise people across games.
- When the page changes or jumps, ignore taps for a moment (2.2). Keep this in mind in 2.4
  and 2.5.
- Suggesting names and commanders used before needs saved data. Add it to the setup screen
  with 3.1.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
