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
| 3.3 | Export and import | done |
| 3.4 | Suggest names and commanders used before; optional note | done |

## Step 4: Statistics and offline
| ID | Task | Status |
|---|---|---|
| 4.1 | Win rates by player and commander | review |
| 4.2 | Offline use and home screen install | todo |

## Step 5: Release
| ID | Task | Status |
|---|---|---|
| 5.1 | Confirm the hosting; check the name and Wizards' fan content policy | todo |
| 5.2 | Release started only by the owner | todo |
| 5.3 | Full test, from idea to release, run from a phone | todo |

## Current task

### 4.1: Win rates by player and commander
Goal: after a few games, everyone can see how often each player and each commander wins.

Acceptance criteria:

Numbers
1. The page "Statistics" has one list for players and one for commanders. Each line shows the
   name, the win rate as a whole percentage, the wins and the number of games.
2. Only games that have ended count. A draw counts as a game for everyone and a win for nobody.
   Conceding or being eliminated makes no difference: only the winner of the game has a win.
3. Two commanders of one player are one line, such as "Tymna + Thrasios", in either order. It is
   apart from each of them alone or with another partner.
4. If two players of one game used the same commander or pair, it counts as one game for that
   line, and as a win if one of them won.
5. Names are the same in the way of decisions 10 and 21, and are shown as they were written in
   the newest game that counts. For a pair this includes the order of its commanders.
6. The most games come first, then the higher win rate, then the name. The order is always the
   same for the same games, whatever order they are loaded in.
7. All games in the storage count, also loaded ones. After a game is deleted, loaded from a
   file, undone or ended, the page is right the next time it opens, without a reload.

Page
8. A button on the setup screen opens it. "Back" and the back button of the phone lead to the
   setup screen with the form as it was. Reloading the page leads to the setup screen, and
   no step is left over in the history of the browser. Past games work as before.
9. The numbers appear only when all games are loaded, so they never change while someone reads.
   While loading, on a failure (with "Try again") and without any ended game, the page says so.
   If games cannot be read, it says how many are missing from the numbers.
10. Opening the page changes nothing on the device and takes no game from another tab.
11. At 360x640, with names of 30 characters and pairs, nothing scrolls sideways and nothing is
    cut off. Buttons are at least 44 px high, contrast is at least 4.5 to 1, the page works with
    the keyboard only, and a screen reader reads each line in a way that makes sense.

Both
12. What worked before still works, and no test is removed or weakened. The database keeps its
    name and version, and no statistics are stored. No new packages. The calculation is in
    `src/game/`, not in `src/ui/`. All six check commands pass. The README is true.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Logic tests:
- a. No games, a win, a draw, an unfinished game, and wins after eliminations and conceding.
- b. Pairs in both orders, a commander alone and in a pair, and the same one used by two players.
- c. Names with other capitals, spaces and accents, and which way of writing is shown.
- d. The order of the lines, with ties, and with the games in another order. Rounding of 1 in 3
  and 2 in 3.
Browser tests, with the real IndexedDB:
- e. Play a game to its end on the screen, open the statistics and find the right numbers.
- f. Delete a game and load a copy: the numbers follow.
- g. The back button, "Back", a reload, and past games after statistics.
- h. No games, only unfinished games, a game that cannot be read, a failure and "Try again".
- i. Long names and pairs at 360x640; the keyboard only.

Out of scope: filters by date or group, charts, changes to past games, other statistics, renaming
people across games, 4.2.

## Waiting for the owner

- Try on a real phone, which no review can do: saving and reopening a game (3.1), past games and
  the back button or back swipe (3.2), saving and loading a copy (3.3), and the suggestions on
  the last card with the phone keyboard open, and the note (3.4). He confirmed only the version
  of 2.5. Problems with saving come before new tasks.
- The checkpoint after step 2: a real game with the group, and the questions in the follow-ups.
- The repository is public and has no licence. He knows; decide it in step 5.

## Small follow-ups

Found in reviews. None blocks other work.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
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
  lets the tabs overwrite each other without a message. The same happens when a copy is
  loaded after clearing the data while an old tab still has one of its games open. Closing
  this gap would make taps wait for the database again.
- Deleting a past game: if the phone deletes it but answers after more than 5 seconds, the app
  says that it could not be deleted, although it is gone. Very unlikely.
- Past games, only with a slow storage or two tabs: going back while "Continue" waits can still
  mark that game as open; "Continue" on a game that another tab finished shows the result with
  undo; a deletion without an answer is not reported on the setup screen; "Continue" during a
  deletion in the same tab blames another tab. No game is lost.
- Past games: a game that is deleted while the list is still loading can show up again until
  the list is loaded the next time. It is really deleted. Look at `usePastGames.ts`.
- Copies: a quick double tap on "Save a copy" can download the same file twice. Saving does not
  warn when the file is over 50 MB, which is over 1000 long games, and could not be loaded. A
  file in a cloud that never arrives leaves "Loading the copy…" until a reload.
- Suggestions, all minor: typing "o" does not find "Ø"; names added or deleted in another tab
  are noticed when the setup screen opens again; a tap within half a second after choosing a
  suggestion is ignored; if the storage never answers about the last game there are none.
- Another tab that looks for names can make a save wait for a few milliseconds. A page closed in
  just that moment loses its last tap. Measured in 3.4, very unlikely, see decision 24.
- Tests, for 3.4: nothing fails if the search for names stops in `useEffect` instead of
  `useLayoutEffect`, if names are not loaded again when a copy finishes on the setup screen, or
  if the bar with the message about saving no longer sticks to the bottom of the result screen.
- With a phone keyboard open, the message about saving may be behind it on the result screen.
- `src/storage/.gitkeep` is no longer needed. Deleting it needs the owner's approval.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
