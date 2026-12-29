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
| 2.6 | Test version on GitHub Pages | review |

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
| 5.1 | Confirm the hosting; check the name and Wizards' fan content policy | todo |
| 5.2 | Release started only by the owner | todo |
| 5.3 | Full test, from idea to release, run from a phone | todo |

## Current task

### 2.6: Test version on GitHub Pages
Goal: open the app from any phone, without the Mac, at https://chrismyrants.github.io/komanda/.

Acceptance criteria:
1. A separate workflow, `.github/workflows/publish.yml`, builds the app and publishes `dist/`
   to GitHub Pages. It starts only by hand, and only `main` can be published.
2. It runs lint, format:check, typecheck, the logic tests, the build and the browser tests
   first, and publishes nothing if one of them fails.
3. Its rights are the smallest that work: reading the code, and only for the job that
   publishes, `pages: write` and `id-token: write`. Actions are official and pinned to a
   commit. No secret or token is stored. Two runs never publish at the same time.
4. The built app works under `/komanda/` as well as at the root, without a different build
   for each: no file is asked for outside its folder.
5. `npm run dev`, `npm run dev -- --host` and the browser tests work as before.
6. `README.md` has the address and says, in a few lines, how the owner publishes.
7. No new packages. All six commands in `README.md` that check the project pass.

Required tests:
- a. A browser test, or a check of the build in the existing test setup, that fails if the
  app asks for a file outside its folder when it is served under `/komanda/`.
- b. By hand: the build served under `/komanda/` opens and a short game can be played.

Can be checked only after the merge: the workflow itself, the secure address, and the screen
staying on.

Out of scope: publishing on every merge, an own domain, offline use, the home screen icon.

## Small follow-ups

Found in reviews. None blocks other work.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- 1.1 was accepted by the owner with a known gap in the tests: the two forms of "é", IDs
  made only of spaces and repeated commander names are not tested on every player
  position. The app handles them correctly. No action planned.
- Import: check the type of every event, because an unknown type makes the totals fail,
  and refuse a draw that has a winner. Do this in 3.3.
- The optional note at the end of a game comes with saving, because it would be lost until
  then. Add it in 3.1 or 3.2, and decide there where it is kept.
- Player IDs are made per form, so the same person has a different ID in every setup.
  Decide in 3.1 how to recognise people across games.
- Setup screen: with text enlarged to 150%, the page scrolls sideways a little at 360 px.
  Check it on a phone that uses larger text, at the checkpoint after step 2.
- Which suggestions were put aside with "Keep playing" is not part of the saved game. Decide
  in 3.1 whether a resumed game should remember it.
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
- Suggesting names and commanders used before needs saved data. Add it to the setup screen
  with 3.1.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
