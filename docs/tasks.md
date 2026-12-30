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
| 3.4 | Suggest names and commanders used before; optional note | review |

## Step 4: Statistics and offline
| ID | Task | Status |
|---|---|---|
| 4.1 | Win rates by player and commander | todo |
| 4.2 | Offline use and home screen install | todo |

## Step 5: Release
| ID | Task | Status |
|---|---|---|
| 5.1 | Confirm the hosting; check the name and Wizards' fan content policy | todo |
| 5.2 | Release started only by the owner | todo |
| 5.3 | Full test, from idea to release, run from a phone | todo |

## Current task

### 3.4: Suggested names and commanders, and a note
Goal: less typing before a game, and room for a few words after it.

Acceptance criteria:

Suggestions
1. While a name field on the setup screen has the focus, the app suggests names of players from
   the saved games. A tap on one fills the field. The same works for commanders.
2. An empty field shows the most recently used ones. Typing keeps the ones in which a word
   starts with the typed text, ignoring capitals and accents. At most 5 are shown.
3. Commanders that this player used before come first, then the others. The most recently used
   comes first in both groups.
4. The same name is suggested once, in the way it was written last (decisions 10 and 21). Names
   that are already in another player field are not suggested, nor is the other commander of
   the same player. Nothing is suggested that is already exactly in the field.
5. Any other name can still be typed. Nothing is filled in without a tap or a key press, and
   suggestions never cover the field that is being typed in.
6. Opening and closing the suggestions does not move the page, so that a tap never lands on
   something else. A tap on a suggestion presses nothing behind it.
7. Suggestions come from all saved games that can be read, also unfinished and loaded ones. The
   names of a deleted game are gone, unless another game has them. A game that just ended
   counts without a reload.
8. The setup screen never waits for the suggestions. If the games cannot be loaded there are
   none, without a message, and a game can be started. With 300 games of 300 events and the
   processor slowed down 6 times, typing is never held up for more than 0.3 seconds.
9. Looking for names changes nothing on the device and takes no game from another tab. It never
   makes a save wait noticeably, in this tab or another one: a new game or a tap is saved as
   surely as before this task, also when the page is closed right after. The search stops when
   people leave the setup screen.

Note
10. The result screen has an optional field "Note" with room for several lines, up to 500
    characters. It is saved while typing: closing the page right after the last letter loses
    nothing. A problem with saving is shown as for any other change.
11. The note is in the details of the game in "Past games", with its line breaks, as plain text.
    Without a note there is nothing about it. It cannot be changed there.
12. Undo on the result screen keeps the note, and it is there again when the game ends again.
    Undo never removes a letter of the note. The next game starts without a note.
13. A note is part of a copy: it is in the file and comes back when the file is loaded. The line
    about the file says that it contains names and notes.
14. Games saved or copied before this task open as before and have no note. The version online
    now can still open a game that has a note. A record in which the note is not a text, or is
    too long, counts as damaged, like any other wrong field.

Both
15. At 360x640, with 6 players, two commanders and names of 30 characters, nothing scrolls
    sideways and nothing is cut off, also with the longest note. Buttons and suggestions are at
    least 44 px high, contrast is at least 4.5 to 1, and everything works with the keyboard
    only. Screen readers are told that there are suggestions and which one is chosen.
16. What worked before still works, and no test is removed or weakened. The database keeps its
    name and version. No new packages. No rule or calculation is in `src/ui/`. All six check
    commands pass. The README is true.

Required tests. The review checks this list. Other gaps in the tests are noted, and block
the task only if the app itself behaves wrongly.
Logic tests:
- a. Which names are suggested and in which order: criteria 2, 3 and 4, with accents, capitals
  and the same name written in two ways.
- b. Records without a note, with a note, with a wrong one and with one that is too long.
Browser tests, with the real IndexedDB:
- c. Play a game, then find its names and commanders suggested, by tap and by keyboard, and
  start a game with them.
- d. The commanders of the chosen player come first. Names in other fields are left out.
- e. Delete a game: its names are gone. Load a copy: its names are there.
- f. Games that cannot be loaded, or never answer: no suggestions, and a game can be started.
- g. The page does not move, and a tap on a suggestion presses nothing behind it.
- h. Write a note and close the page at once: it is there after opening, and in the details.
- i. Note, undo, end again; then a new game without a note.
- j. A note goes through a copy to an empty browser, with line breaks, emoji and HTML.
- k. A note that cannot be saved shows the message. A tab that lost the game cannot save one.
- l. 6 players, two commanders, long names and the longest note at 360x640; the keyboard only.
- m. While the names of many games are being read: start a game and close the page at once, and
  tap in another tab and close that one. Nothing is lost.

Out of scope: card search, suggestions from outside the phone, changing a note later, notes in
the list, search, statistics, renaming people across games.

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
- `src/storage/.gitkeep` is no longer needed. Deleting it needs the owner's approval.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
