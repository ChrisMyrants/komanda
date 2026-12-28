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
| 1.4 | Elimination suggestions, conceding, end of game | review |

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

### 1.4: Elimination suggestions, conceding, end of game
Goal: suggest who should be eliminated, record who is out and why the game ended, and
work out the final standings.

Acceptance criteria:
1. Suggestions are calculated, never stored. A player still in the game is suggested at 0
   life or less, at 21 or more damage from a single commander, and at 10 or more poison.
   Every reason that applies is given, and for damage also which commanders.
   The last player still in the game is never suggested, because criterion 6 would refuse it.
2. A suggestion changes nothing by itself. The player stays in the game until an
   elimination is added.
3. Elimination and conceding are two different types of event, each with an ID, a time and
   a player. An elimination is accepted with or without a suggestion.
4. A player who was eliminated or conceded is out. Any later event for that player is
   refused, with its own reason: life, damage taken, poison, elimination and conceding.
5. Damage dealt to others by a commander of a player who is out is still accepted.
6. The last player still in the game cannot be eliminated or concede. This has its own reason.
7. When one player is left, that player is suggested as the winner. Before that, and after
   the end of the game, there is no suggested winner.
8. The end of the game is an event with an ID, a time and either a winner or a draw. It is
   accepted with any number of players left. The winner must be a player who is still in the
   game: an unknown player and a player who is out are refused, with different reasons.
9. After the end of the game every new event is refused, with its own reason, and there are
   no suggestions.
10. Undo works on all three new types. It brings back the player, the suggestions or the
    running game.
11. Standings exist only after the end of the game, and are calculated. The winner is first.
    Other players still in the game share the next place. Players who are out follow, the
    last one out ranked highest. After a draw, all players still in the game share first
    place. After a shared place, the next place skips as many numbers as players shared it:
    1, 2, 2, 4.
12. The new events never change life, poison or commander damage, and appear in the history
    like any other. The rules for IDs and times hold for them too.
13. A game with every type of event stays the same after JSON and back, and gives the same
    suggestions, winner and standings.
14. The behaviour of 1.1 to 1.3 does not change, and none of their tests is removed or weakened.
15. All six commands in `README.md` that check the project pass.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
- a. Suggestion limits: life 1, 0 and -1; damage 20, 21 and 22 from one commander; poison 9,
  10 and 11.
- b. No suggestion for 21 damage split over two commanders, also of the same player, while
  life is above 0.
- c. All three reasons at once; two commanders with 21 or more each; two players suggested
  at the same time.
- d. A suggestion goes away when its reason does, when the player is out, and when the
  player is the last one left. That player is then only the suggested winner.
- e. Elimination with and without a suggestion. Conceding. The two can be told apart.
- f. For a player who is out by elimination, and for one who conceded: each of the five
  types of event in criterion 4 is refused.
- g. A commander of a player who is out deals damage to another player.
- h. The last player cannot be eliminated or concede, in a 2-player and a 6-player game.
- i. Suggested winner: none with 2 left, one with 1 left, none after the end.
- j. End with a winner when 1 player is left, and earlier with more left. End with a draw.
  Unknown winner and winner who is out refused.
- k. After the end: one event of each of the six types is refused, and suggestions are empty.
- l. Undo of an elimination, a concession and an end of game, and then adding an event that
  was refused before.
- m. Standings: none before the end; a full 6-player game to the last player; an early end
  with a winner, 3 players left and 3 out; a draw with 2 left and 2 out; a draw with nobody
  out. Eliminations and concessions are mixed in at least one.
- n. Standings follow the order in which events were added, also when times go backwards.
- o. Life, poison, damage and history after each new type of event.
- p. Empty ID, repeated ID and invalid time for each new type.
- q. JSON and back with all six types.

Out of scope: screens and words, putting a suggestion aside, the note at the end of a game,
win rates, storage and new packages.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- History: calculating 500 events takes about 50 to 120 ms on the owner's Mac, and
  commander damage is the slowest. In 2.3, do not recalculate it on every render, and
  measure it on a phone.
- Import: check the type of every event, because an unknown type makes the totals fail.
  Do this in 3.3.
- Elimination suggestions stay as long as their reason does. The game screen needs a way
  to put one aside when a card keeps the player in the game. Do this in 2.4.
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
