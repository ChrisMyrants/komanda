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
| 2.1 | Design of the setup and game screens | doing |
| 2.2 | Setup screen | todo |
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

### 2.1: Design of the setup and game screens
Goal: choose the design before any screen is built, using a clickable mock-up.

Acceptance criteria:
1. `docs/design/mockup.html` shows the setup screen, two options for the game screen,
   commander damage and poison, and the question whether a player is out, for 2 to 6 players.
2. It fits a screen 360 px wide without scrolling sideways.
3. The owner has tried it on a phone and chosen an option.
4. The choice, the oldest browsers to support and the reasons are in `docs/architecture.md`.

Out of scope: app code, history and end of game screens.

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
- Decide the oldest browsers to support in 2.1. The standings use `toReversed()`, which
  needs roughly Safari 16 or Chrome 110.
- Setup screen: limit the length of names, and refuse names made only of invisible
  characters. Do this in 2.2.
- Zoom and sideways scrolling at 360 px were checked by hand. Add a test with 2.2.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
