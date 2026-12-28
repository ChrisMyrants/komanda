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
| 2.2 | Setup screen | review |
| 2.3 | Game screen: life, undo, history | todo |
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

### 2.2: Setup screen
Goal: fill in the players on a phone and start a real game.

Acceptance criteria:
1. The app opens on the setup screen: "komanda" as main heading, four empty players and a
   starting life of 40. The look follows the setup screen in `docs/design/mockup.html`.
2. Players can be added up to 6 and removed down to 2. At a limit, the button is disabled.
   Removing a player keeps what was typed for the others.
3. Each player has a name and a commander, and a second commander can be added and removed.
   Fields accept at most 30 characters.
4. Starting life can be changed with buttons and by typing.
5. Exactly one player goes first: player 1 at the start. It can be picked by hand or at
   random, and the choice is visible without relying on colour only. If that player is
   removed, player 1 goes first.
6. "Start game" with wrong data starts nothing. Every problem is shown at the same time, in
   plain words, next to its field and linked to it for screen readers. Focus moves to the
   first one. Typed data is never lost.
7. The problems shown: empty name, the same name as another player (marked on both), empty
   commander, and starting life that is not a whole number of 1 or more.
8. The rules stay in `src/game/`. The screen asks the game logic which problems there are
   and where, and does not repeat a rule. `createGame` refuses exactly the same data.
9. A name made only of invisible characters, such as a zero-width space, counts as empty.
10. "Start game" with good data creates a game with `createGame` and shows a simple page
    with each player's name and life, and who goes first. "Back to setup" returns with
    everything still filled in.
11. IDs, the time and the random choice are made outside `src/game/`. Everything works when
    the app is opened over plain http from another device on the network, where
    `crypto.randomUUID` does not exist.
12. At 360 px wide with 6 players and two commanders each, nothing scrolls sideways, pinch
    zoom works, buttons and fields are at least 44 px high, and text in fields is at least
    16 px, so that iOS does not zoom in.
13. Every field and button has a label for screen readers, the screen works with a keyboard
    only, and text has a contrast of at least 4.5 to 1.
14. The build targets the browsers in decision 17 of `docs/architecture.md`.
15. The behaviour of step 1 does not change, except for criterion 9, and none of its tests
    is removed or weakened. All six commands in `README.md` that check the project pass.
16. A repeated tap on "Start game" does nothing else. For half a second after the page jumps
    to a problem or changes to another page, taps are ignored, so that a control that moved
    under the finger is not pressed by accident.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Logic tests:
- a. Each problem in criterion 7, with its position, on the first and the last player, and
  on a first and a second commander. Several problems at once are all reported.
- b. No problems for valid data, and `createGame` accepts it. For each problem in a,
  `createGame` refuses the same data.
- c. Invisible names: empty for a player and for a commander. A normal name with an accent
  or an emoji is still accepted.
Browser tests, on the phone screen:
- d. A 4-player game from an empty form to the simple page, with the right names, life and
  first player.
- e. 2 and 6 players: adding and removing, the limits, and what was typed stays with the
  right player after one in the middle is removed.
- f. A second commander added, removed and used.
- g. First player by hand, at random, and after that player is removed.
- h. Several problems at once: all messages, focus on the first, the link between message
  and field, and a message that goes away once it is fixed and "Start game" is tapped again.
- i. Starting life by button and by typing, and a wrong value.
- j. "Back to setup" keeps everything.
- k. No sideways scrolling with 6 players and two commanders each, and the page allows zoom.
- l. Start game works when `crypto.randomUUID` is missing.
- m. Two quick taps on the same spot of "Start game": with an empty field and "x" landing
  under the finger, no player is removed and nothing typed is lost; with valid data, the
  started page stays open. After the pause, taps work again.

Out of scope: the real game screen, saving, suggesting names used before, history, end of
game, an install icon and new packages.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- History: calculating 500 events takes about 50 to 120 ms on the owner's Mac, and
  commander damage is the slowest. In 2.3, do not recalculate it on every render, and
  measure it on a phone.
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
- Setup screen: a starting life of six digits is cut off in its field, although the value is
  right. Fix it at the start of 2.3.
- When the page changes or jumps, ignore taps for a moment (2.2). Keep this in mind in 2.3
  to 2.5.
- Setup screen: "x" removes an empty player at once, and asks first when something is typed
  for that player (owner's choice). Do this at the start of 2.3.
- Suggesting names and commanders used before needs saved data. Add it to the setup screen
  with 3.1.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
