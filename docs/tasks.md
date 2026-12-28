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
| 0.5 | Automatic checks on GitHub | review |

## Step 1: Game logic
| ID | Task | Status |
|---|---|---|
| 1.1 | Players, commanders and life changes as events | todo |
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

### 0.5: Automatic checks on GitHub
Goal: GitHub runs every project check on a clean machine before a change reaches `main`.

Acceptance criteria:
1. One workflow file in `.github/workflows/` runs on every pull request and on every push to `main`.
2. It installs with `npm ci` on Node 24 and runs `lint`, `format:check`, `typecheck`,
   `test`, `build` and `test:e2e`, using the npm commands from `package.json`.
3. Any failing check makes the run fail. No step hides or ignores an error.
4. The workflow has read-only access to the code (`contents: read`), uses no secrets and
   publishes nothing.
5. It uses only actions made by GitHub (`actions/*`), each pinned to a full commit SHA
   with its version in a comment.
6. The job has a time limit of 15 minutes or less, and a new push to a pull request
   cancels its older run.
7. Only Chromium is installed for the browser test.
8. `README.md` says in a line or two what runs on GitHub and when.
9. After the owner approves the push: the run on the pull request passes on GitHub.

Out of scope: publishing, branch protection, dependency update bots, other browsers,
app code and new packages.

## Small follow-ups

Found in the reviews of 0.3 and 0.5. None blocks other work.
- Lint: `src/game/` can still use React and browser types without an import
  (`React.ReactNode`, `Window`), and `src/main.tsx` is not in the import rules.
  Fix with 1.1.
- Lint: `.jsx` files are not checked. The project uses only TypeScript. Fix with 1.1.
- Lint: nothing stops `src/ui/` from using IndexedDB directly. Fix with 3.1.
- Lint: warnings, such as a missing `useEffect` dependency, do not fail the check.
  Make them fail (`--max-warnings 0`) with 1.1.
- Zoom and sideways scrolling at 360 px were checked by hand. Add a test with 2.2.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
