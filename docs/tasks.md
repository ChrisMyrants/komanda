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
| 2.4 | Commander damage, poison, elimination | review |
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

### 2.4: Commander damage, poison, elimination
Goal: record commander damage and poison on the game screen, and take players out of the game.

Acceptance criteria:
Fixes from the review of 2.3, first:
1. Pulling the page down does not reload it, on the setup and on the game screen.
2. Undo, History, Leave and the new buttons work while another finger is on the screen. One
   tap with a pen counts once, also with a pen that sends no touch events.
Commander damage and poison:
3. Each area has a button that shows the highest damage from a single commander and the
   poison counters. It opens a panel for that player, which follows the mock-up.
4. The panel shows the player's name and life, and one line for every commander in the game,
   also the player's own, with the names of the commander and its player, the damage taken
   and "+1". Below are the poison counters with minus and plus. Minus is disabled at 0.
5. One tap on "+1" adds 1 to that damage and takes 1 life, at once. Quick taps become one
   event as in decision 16, with one group for each commander, one for poison and one for
   life. A wrong tap is taken back with the "Undo" button in the panel.
6. Closing the panel, undo, history and taking a player out add all waiting taps first.
   Life in the area and in the panel always counts the waiting taps of life and damage.
Elimination:
7. When a player reaches a limit, the app asks "Is Anna out?" with every reason in words,
   and the choices "Yes, out" and "Keep playing". It uses the suggestions of `src/game/`.
   It asks when the taps are added, not while they are waiting, and not while a panel is open.
8. After "Keep playing" it does not ask again for the same player and the same reason. It
   asks again for a new reason, which includes another commander, and when the reason went
   away and came back.
9. When several players reach a limit, it asks about one after the other. A question that is
   open stays about the same player until it is answered or none of its reasons applies any
   more, also when a player earlier in the list reaches a limit meanwhile. The last player
   in the game is never asked about.
10. The panel has "Out" and "Concede", for when there is no suggestion. They act at once,
    close the panel and say what happened, and undo takes it back. They are disabled for the
    last player in the game.
11. The area of a player who is out is grey, says "Out" or "Conceded", and its buttons are
    disabled. Their commanders stay in the panels of the others.
12. Undo works for all of it and says what it took back. History shows all of it.
Quality:
13. Rules and limits stay in `src/game/`. All changes go through `addEvent` and
    `undoLastEvent`. Decision 16 holds for damage and poison as well.
14. With 6 players, two commanders each and 500 events, most of them commander damage, and
    the processor slowed down 6 times, a tap shows within 100 ms, and the panel and the
    history open within 1 second.
15. At 360x640 the game screen with 6 players still fits without scrolling. The panel may
    scroll down, but not sideways, also with names of 30 characters. Buttons are at least
    44x44 px, contrast is at least 4.5 to 1 also in grey areas, and everything has a label
    with the player's and the commander's name and works with the keyboard.
   When part of the panel is out of sight, it is visible that it scrolls.
16. Opening and closing the panel or the question ignores taps for half a second.
17. What worked before still works, and none of the tests is removed or weakened. All six
    commands in `README.md` that check the project pass.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Logic tests:
- a. Grouping: life, damage from two commanders and poison of one player at the same time
  become four events, in the order of their last taps. A poison sum of 0 adds nothing.
- b. Which suggestions are asked about: a new one, one put aside, another reason, another
  commander, a reason that went away and came back, and several players.
Browser tests, on the phone screen:
- c. The page does not reload when pulled down: the style that prevents it is in place on
  both screens.
- d. Undo and History work while another finger is on the screen. A pen counts once.
- e. Damage from a first and a second commander and from the player's own: damage, life,
  the button in the area, and one event for quick taps.
- f. Poison up and down, disabled at 0, and life unchanged.
- g. Undo in the panel: waiting and finished changes of damage and poison.
- h. The question at 0 life, at 21 damage and at 10 poison, with its reason; not at 1 life,
  20 damage or 9 poison; not while taps are waiting.
- i. "Keep playing", and then: the same reason again, a new reason, and gone and back.
- j. "Yes, out": the grey area, disabled buttons, their commander in another panel, undo.
- k. Two players at a limit are asked about in turn, also when the second one to reach it is
  earlier in the list and the first question is still open. With two players left, only one
  can go out.
- l. "Out" and "Concede" without a suggestion, disabled for the last player, and undo.
- m. History with all types of event from this task.
- n. 6 players with two commanders each and long names: the screen fits, and the panel does
  not scroll sideways.
- o. A second tap right after opening and closing the panel, and right after the question
  appears and is answered, does nothing.
- p. The keyboard only: damage, poison, close, and answering the question.

Out of scope: the end of the game, the suggested winner and a draw, saving, removing damage
other than with undo, sharing a place, turning the panel towards a player, and new packages.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- Import: check the type of every event, because an unknown type makes the totals fail,
  and refuse a draw that has a winner. Do this in 3.3.
- The optional note at the end of a game is not part of the game logic yet. Decide in 2.5
  where it is kept.
- Player IDs are made per form, so the same person has a different ID in every setup.
  Decide in 3.1 how to recognise people across games.
- When the page changes or jumps, ignore taps for a moment (2.2). Keep this in mind in 2.5.
- Setup screen: with text enlarged to 150%, the page scrolls sideways a little at 360 px.
  Check it on a phone that uses larger text, at the checkpoint after step 2.
- Which suggestions were put aside with "Keep playing" is not part of the saved game. Decide
  in 3.1 whether a resumed game should remember it.
- When every player still in the game reaches a limit at once, the way to a draw comes with
  the end of the game. Do this in 2.5.
- "Concede" is close to the poison buttons and acts at once. Ask at the checkpoint after
  step 2 whether anyone hit it by accident.
- Suggesting names and commanders used before needs saved data. Add it to the setup screen
  with 3.1.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
