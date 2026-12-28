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
| 1.2 | Commander damage and poison | review |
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

### 1.2: Commander damage and poison
Goal: record commander damage and poison as events, and calculate their totals.

Acceptance criteria:
1. Commander damage is one event with an ID, a time, the commander that deals it, the
   player who takes it and an amount. The amount is a whole number of 1 or more.
2. That one event adds to the damage the player has taken from that commander and lowers
   the player's life by the same amount.
3. Damage is counted for each pair of player and commander. Two commanders of the same
   player are counted separately. A player can take damage from their own commander.
4. A poison change is one event with an ID, a time, a player and an amount. The amount is
   a whole number, negative when counters are removed, and never 0.
5. A poison change that would bring the player's counters below 0 is refused, with its own
   reason. Poison never changes life.
6. An unknown player or commander is refused. The caller can tell the two apart. A player
   ID is not accepted as a commander, nor a commander ID as a player.
7. The rules for IDs and times from 1.1 hold for every type of event. Event IDs are unique
   across types.
8. Totals are calculated from the events and never stored. Every player has a poison total
   and a damage total for every commander in the game, 0 when nothing happened.
9. Totals can go past 10 poison and 21 commander damage. Nothing happens at those limits yet.
10. A game with all three types of event stays the same after JSON and back, and so do its totals.
11. The behaviour of 1.1 does not change, and none of its tests is removed or weakened.
12. All six commands in `README.md` that check the project pass.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
- a. In a 2-player game, one refusal for each reason that `createGame` can give, with the
  bad data on player 2 where the rule is about a player.
- b. Commander damage: amounts 1 accepted; 0, -1, 1.5, NaN and 2^53 refused; unknown
  player; unknown commander; a player ID given as commander; a commander ID given as player.
- c. Poison: amounts 1 and -1 accepted; 0, 1.5, NaN and 2^53 refused; unknown player;
  going down to exactly 0 accepted; going to -1 refused, also when another player has
  enough counters.
- d. Empty ID, repeated ID and invalid time, each for both new types. A repeated ID is also
  tested between two different types.
- e. Life after commander damage, after poison, and after a mix of all three types.
- f. Damage totals in a 6-player game: taken by the first, a middle and the last player;
  dealt by a first and a second commander; from the player's own commander; two hits from
  the same commander added together.
- g. Totals of 9, 10 and 11 poison, and of 20, 21 and 22 commander damage.
- h. Totals of a new game are all 0, and complete for 2 and for 6 players.
- i. JSON and back, with all three types. A refused event leaves the game unchanged.

Out of scope: undo, history, elimination and any warning at 10 or 21, storage, screens and
new packages.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- Events keep the order in which they were added, even if a time is earlier. Test it in 1.3.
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
