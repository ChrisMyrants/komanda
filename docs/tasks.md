# Tasks

Luke keeps this file up to date.
Status: `todo`, `doing`, `review`, `done`.

## Step 0: Foundations
| ID | Task | Status |
|---|---|---|
| 0.1 | Project documents and agent files | done |
| 0.2 | Permission rules | done |
| 0.3 | App skeleton with lint, tests and build | review |
| 0.4 | Private GitHub repository | todo |
| 0.5 | Automatic checks on GitHub | todo |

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

### 0.3: App skeleton with lint, tests and build
Goal: an almost empty app that starts, and one command for each kind of check.

Acceptance criteria:
1. React, strict TypeScript and Vite are set up with npm, and `package-lock.json` is committed.
   Every direct dependency is a tool listed in `docs/architecture.md` or a helper package it needs.
2. `npm run dev` serves a page that shows the name "komanda" as its main heading,
   with no errors in the browser console.
3. These commands exist and pass: `npm run lint` (ESLint), `npm run format:check` (Prettier),
   `npm run typecheck`, `npm test` (Vitest, runs once and exits),
   `npm run test:e2e` (Playwright, starts the app by itself) and `npm run build`.
4. `src/game/`, `src/storage/` and `src/ui/` exist.
5. Lint fails if a file in `src/game/` imports React, `src/storage/` or `src/ui/`, or uses
   browser globals such as `window`, `document`, `localStorage` or `indexedDB`.
   Lint also fails if `src/storage/` imports `src/ui/`.
6. One Vitest test covers a small pure function in `src/game/` that is not a game rule.
   One Playwright test checks the heading at a phone-sized screen. Each fails if the code
   it covers is broken.
7. At a width of 360 px the page does not scroll sideways, and pinch zoom is not disabled.
8. `README.md` lists the Node version needed, the first-time setup and every command.
9. After the checks run, `git status` shows no generated files.

Out of scope: real screens, game rules, storage code, GitHub, automatic checks on
GitHub, offline support, icons and visual design.

## Task template

```
### ID: title
Goal: one sentence
Acceptance criteria: a list of things that can be checked
Out of scope: what not to touch
```
