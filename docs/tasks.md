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
| 1.3 | Undo and event history | review |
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

### 1.3: Undo and event history
Goal: take back the last event, and list everything that happened with the totals after
each event.

Acceptance criteria:
1. Undo returns a new game without its last event, whatever its type. The old game is unchanged.
2. Undo can be repeated until no events are left. Then it is refused, with its own reason.
3. After an undo, all totals are the same as before that event was added. For commander
   damage, that means both the damage and the life.
4. After an undo, new events can be added as usual. The ID of the removed event can be used again.
5. The history has one entry for each event, in the order they were added, also when a
   later event has an earlier time.
6. Each entry gives the event and the totals of every player right after it: life, poison
   and damage from each commander.
7. The totals in the last entry are the same as the current totals of the game. A new game
   has an empty history.
8. The history is calculated from the events and never stored. An undone event is no longer
   in it, and nothing records that an undo happened.
9. Undo and history give the same result for a game that went to JSON and back.
10. The behaviour of 1.1 and 1.2 does not change, and none of their tests is removed or weakened.
11. All six commands in `README.md` that check the project pass.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
- a. Undo of each of the three types of event as the last one, comparing the whole game
  with the game before that event.
- b. All totals after undoing each type: life, poison and commander damage.
- c. Undo repeated on a game with three events of different types, back to the new game,
  and then refused. Undo on a new game refused.
- d. The old game is unchanged after an undo and after a refused undo.
- e. After an undo: a new event is accepted, also with the ID of the removed event.
- f. After an undo of a poison change, removing more counters than are left is refused.
- g. History of a new game is empty.
- h. History of a 6-player game with all three types: the right events, in order, with the
  right totals after each one, for the players who changed and for those who did not.
- i. History order, and undo removing the last one added, when the last event has the
  earliest time.
- j. The last entry has the same totals as the current game. History after an undo no
  longer has that event.
- k. Undo and history after JSON and back.

Out of scope: redo, undoing an event that is not the last, words or layout for the history,
elimination, storage, screens and new packages.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- The poison and commander damage totals do not warn when a new event type is forgotten.
  Keep it in mind in 1.4.
- History: calculating 500 events takes about 50 to 75 ms on the owner's Mac. In 2.3, do
  not recalculate it on every render, and measure it on a phone.
- Import: check the type of every event, because an unknown type makes the totals fail.
  Do this in 3.3.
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
