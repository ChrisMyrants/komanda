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
| 1.1 | Players, commanders and life changes as events | review |
| 1.2 | Commander damage and poison | todo |
| 1.3 | Undo and event history | todo |
| 1.4 | Elimination suggestions, conceding, end of game | todo |

## Step 2: Playable game
| ID | Task | Status |
|---|---|---|
| 2.1 | Design of the setup and game screens | todo |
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

### 1.1: Players, commanders and life changes as events
Goal: game logic that creates a valid game, records life changes as events and
calculates each player's life from them.

Acceptance criteria:
1. A game can be created with 2 to 6 players. Each has an ID, a name and one or two
   commanders, and each commander has its own ID and name. 1 and 7 players, and 0 and 3
   commanders, are refused.
2. Starting life is 40 unless another value is given. It must be a whole number of 1 or more.
3. The game records which player goes first. An ID that is not in the game is refused.
4. Names are cleaned with `normalizeName`. Empty player or commander names are refused.
   Two players cannot have the same name, ignoring capitals. Commander names may repeat,
   in the same game or for the same player. Two Unicode forms of the same text, such as
   the two ways to write "é", count as the same name.
5. IDs must not be empty. Player and commander IDs share one set and are unique within a
   game. Event IDs are unique among events. An ID made only of spaces counts as empty.
6. A life change is an event with a unique ID, a time, a player ID and an amount.
   The amount is a whole number, negative for a loss, and never 0. An unknown player
   is refused.
7. Life is calculated from starting life and the events. It is not stored in the game.
   It can reach 0 and go below 0.
8. Adding an event returns a new game and leaves the old one unchanged.
   Refused data never changes a game, and the caller can tell the reasons for refusal
   apart without reading message text.
9. IDs and times are passed in. `src/game/` does not create them and uses no clock,
   randomness or browser feature. A game has an ID and a start time too.
10. A game stays the same after being turned into JSON and back, so it can be saved later.
11. Every rule above has a Vitest test at its limits. Rules about each player are tested in
    a 6-player game on the first, a middle and the last player, and rules about each
    commander on the first and the second. Each test fails if its rule is removed or
    skips one of those positions. Other ways to break a rule that the tests miss are
    noted, and block the task only if the app itself behaves wrongly.
12. Lint also refuses, in `src/game/`: React and browser types used without an import
    (`React.ReactNode`, `Window`), `Math.random`, `Date.now()` and `new Date()`.
    Lint refuses importing `src/main.tsx` from `src/game/` and `src/storage/`, checks
    `.jsx` files with the same layer rules, and fails on warnings.
13. All six commands in `README.md` that check the project pass.

Out of scope: commander damage, poison, undo, elimination, conceding, end of game,
choosing the first player at random, storage, screens and new packages.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- `calculateLife` adds every event. In 1.2 it must look at the event type, with a test
  that poison does not change life.
- Events keep the order in which they were added, even if a time is earlier. Test it in 1.3.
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
