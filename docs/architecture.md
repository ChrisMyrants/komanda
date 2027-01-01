# Architecture

## Overview

```
Screens (React)          setup, game, history, statistics
      |
Game logic (TypeScript)  rules, totals, undo, win rates
      |
Storage                  on the device (IndexedDB), export and import
```

| Folder | Contains | Must not |
|---|---|---|
| `src/game/` | Pure game logic | Import React, browser APIs or storage |
| `src/storage/` | A storage interface and its IndexedDB version | Contain game rules |
| `src/ui/` | React screens and components | Contain game rules or talk to IndexedDB directly |

## Tools

React, TypeScript (strict), Vite, Vitest for logic tests, Playwright for browser
tests, ESLint and Prettier. Anything else needs the owner's approval.

Small helper packages that these tools need are included, such as the React plugin
for Vite, the TypeScript add-ons for ESLint and type definitions.
**Why:** the listed tools do not work together without them. The owner approved this
with task 0.3. A package that adds a new capability to the app still needs approval.

## Decisions

### 1. A game is a list of events
Examples: "Anna loses 3", "Marco's commander deals 5 to Anna", "Anna is eliminated".
Current totals are calculated from the list and never stored separately.

**Why:** undo, history, resuming and statistics all come from the same data.

### 2. Commander damage is one event
It adds to the damage from that commander and lowers life by the same amount, so
the two can never disagree. Damage is counted per commander, not per player.
Rare exceptions, such as damage that causes no life loss, are corrected by hand.
The amount is always 1 or more: a mistake is fixed with undo. A player can take damage
from their own commander, because an opponent can take control of it.

### 3. Undo removes the last event
Version 1 has no redo.

### 4. Every game and event has a unique ID and a time
**Why:** import can skip duplicates, and sync can be added later.

### 5. Saved data and exported files carry a version number
**Why:** old data must still open after the format changes.

### 6. No server in version 1
One phone is enough for the table. Revisit this for backup, sync or shared statistics.

### 7. Web first, mobile apps later
Designed for phones from the start. Capacitor is the first option to try for app
stores, because it reuses the interface.

### 8. Game logic receives IDs and times from outside
`src/game/` never creates an ID, reads the clock or picks something at random.
**Why:** the same input always gives the same result, so tests are simple and exact.

### 9. Life can go below 0
**Why:** some cards keep a player in the game at 0 or less, and someone always
confirms an elimination.

### 10. Player names are unique within a game, ignoring capitals
**Why:** otherwise the history and the win rates would be ambiguous.
A few rare letters whose capital form is special, such as "ß" and "SS" or "ǰ", still
count as different. Handling them needs language rules that are not worth it here.

### 11. Poison counters never go below 0
They can be removed, but a change that would go below 0 is refused. Poison never
changes life.
**Why:** a player cannot have fewer than zero counters, so it must be a typing mistake.

### 12. The app suggests, a person decides
Eliminations and the winner are only suggested. Someone adds the event, and an
elimination is possible without a suggestion.
**Why:** many cards change who loses and when.
After "Keep playing", the app asks again only for a new reason, or when the reason went away
and came back.
**Why:** a card can keep a player in the game at 0 life for many turns.
The same holds for the winner: after "Keep playing", or after undoing the end of the game,
the app asks again only when someone came back into the game and went out.

### 13. A player who is out no longer changes
Later events for that player are refused, and a mistake is fixed with undo. Their
commanders can still deal damage, because an opponent may control them.
**Why:** it prevents taps on the wrong player and keeps the final totals.

### 14. Someone is always left in the game
The last player cannot be eliminated or concede. If the last players lose at the same
time, the game ends as a draw while they are still in it.
**Why:** otherwise the order of the taps would decide who comes first.

Two players who go out at the same moment, with others still in, get different places in the
order of the taps. The owner can judge this after the first real game.

### 15. The phone lies flat, and each area faces its player
The owner chose option A in `docs/design/mockup.html`. Undo, history and end of game sit
in a bar between the areas. The panel for commander damage and poison covers the screen
and faces one way. The mock-up shows the look and the behaviour, but its code is not reused.
**Why:** one phone serves the whole table, and everyone changes their own life total.

### 16. Quick taps on life become one event
Taps on the same player that follow each other closely are added together, so seven taps
on minus are one change of -7. The mock-up waits 1.5 seconds after the last tap.
**Why:** the history stays short, and undo takes back the whole change.

Each player's taps are grouped on their own, because several people may tap at once. The
event is added when the group is finished, and undo or opening the history finishes it.

Damage from each commander and poison are grouped in the same way, each on its own.

On all buttons of the game screen, fingers and pens act when they are lifted (`pointerup`),
and mouse, keyboard and screen readers on `click`.
**Why:** browsers send no `click` when two fingers overlap, so taps would be lost when two
people tap at once.

### 17. Oldest browsers: Safari on iOS 16 and an up-to-date Chrome on Android
**Why:** the layout and the game logic use features that older browsers do not have.

### 18. The app is on GitHub Pages, and the repository is public
The owner chose this on 29 December 2026. Publishing is started by hand from `main`.
**Why:** it needs no other account and is free for public repositories. Starting it by hand
keeps publishing a decision of its own.

Browsers tie saved data to the address. After saving exists (3.1), changing the address
would leave saved games behind. All Pages sites of the same GitHub account share one
storage area, so names of databases must start with `komanda`.

On 31 December 2026 the owner chose to keep this address for version 1. **Why:** it is free, the
rules of GitHub Pages allow an app that sells nothing, and saved games stay where they are.

### 19. The whole game is saved after every change
One record per game, replaced each time, with its version number. Waiting taps are saved as
if their group were finished. The answers "Keep playing" are saved next to the game, not as
events, because they change no total.
**Why:** phones close pages in the background without warning, so there is no safe later
moment. One record cannot be half saved.

Every change is sent to the database at the moment of the tap, without waiting for the one
before. To make that safe, a tab takes the game while loading it: the tab that opened a game
last owns it, and the database refuses changes from an older one.
**Why:** a page that waits for an answer before it writes can be closed in between. A first
version took the game at the first change instead, and could lose a tap there.

### 20. The app opens where it was left
It goes straight back to the open game, without asking.
**Why:** a phone may reload the page several times in one evening.

It never opens in the list of past games. A game that was left unfinished, for example
because another game was started in a second tab, can be continued from that list.

### 21. People are recognised across games by their name
Two games have the same person, or the same commander, when the names are equal in the way of
decision 10. IDs stay unique per setup. **Why:** there are no accounts, and the name is all
people type. Two people with the same name must write it differently.

### 22. A copy is one file, and loading it only adds games
The file contains every saved game as it is stored, also the ones that cannot be opened.
**Why:** a copy that leaves something out without saying so is not a safe copy.

A game that is already on the device is never changed by a file. **Why:** the file is
usually the older version, and a mistake here could destroy a real game. A game that was
deleted comes back, because someone chose to load the file.

A file of more than 50 MB, or a game of more than 5000 events, is not loaded. **Why:** both
are far more than real use, and a made-up file could otherwise freeze the page.

### 23. The note is an optional field next to the game
It is not an event, and the version number of the records stays the same. **Why:** undo is for
the game, not for text. A record without the field simply has no note, so old games open as
before, and an older version of the app can still open a game that has one. The price: an older
version that changes such a game, or loads it from a file, loses its note.

### 24. A save never waits for the search for names
The setup screen reads all games to suggest names. It does so in very short transactions, a few
games each, starts only after the last game is saved, and stops when people leave the screen.
**Why:** a save has to wait until a read of the same store ends, and a page that is closed
before that loses it. One long read is simpler, but lost new games in the first review.

The list of past games, the statistics and the export do read everything at once, because they
must show one consistent moment. The statistics first wait until the last game is saved.

### 25. How win rates are counted
A draw is a game for everyone and a win for nobody. Two commanders of one player count as one
pair, in either order. The owner chose both on 31 December 2026. **Why:** the number of games
matches what was really played, and a pair is one deck.

If two players of one game use the same commander, that is one game for it, and a win if one of
them won. **Why:** the page says "games", so a game must not count twice.

Win rates are worked out from the saved games each time and never stored. **Why:** deleting,
undoing or loading a game cannot leave wrong numbers behind (decision 1).

### 26. Offline use is written by hand, without a package
A small service worker, a script that the browser runs next to the page, stores all files of the
app and answers from there. **Why:** the app is only a few files, so a package would add more to
understand than it saves.

A new version is downloaded in the background and used from a later opening on. The app never
reloads by itself. **Why:** a reload in the middle of a game is worse than a version that comes
one opening later. A version is used only when all its files are there.

If stored files are lost later, the worker stores them again at the next opening with a
connection. Until then the page comes from the server. **Why:** a worker stays on the phone and is
hard to take back, so it must be able to repair itself.

### 27. On an iPhone, the app on the home screen has its own saved games
Safari and an app on the home screen do not share storage. Games move with a copy (decision 22).
**Why:** this is how iOS works, and the app cannot change it.

### 28. The icon is a plain "k"
White stem, gold arms, dark grey behind. The owner approved it on 31 December 2026. The source is
`icon/icon.svg`, and `node icon/render.ts` makes the pictures in `public/` from it. **Why:** it is
readable at a small size and has nothing to do with the artwork of Wizards of the Coast.

### 29. The name stays "komanda"
Checked on 31 December 2026: no Magic app or life counter with this name was found in the US App
Store or on GitHub. Apps for restaurants and a team chat use it, and several domains are taken.
Trademark registers were not searched. Do that before an app store version.

### 30. komanda is free and says that it is unofficial
Wizards' fan content policy (last updated 15 November 2017, read on 31 December 2026) asks for
both. The note is on the setup screen and in the README. Asking for money or a registration, or
using Wizards' logos or trademarks, would break the policy. It also limits the use of game
mechanics, and how that applies to a life counter is not clear. Wizards can object at any time.
**Why:** following the policy is the best protection a fan project has. This is not legal advice.

### 31. The code has the MIT licence
The owner chose it on 31 December 2026. **Why:** it is short, common, and lets others learn from the
code and reuse it. It covers only our own work, nothing that belongs to Wizards.

### 32. A release is a tag on a published commit
`main` is published first and checked online. Then that commit gets a tag, such as `v1.0.0`, and a
release with notes on GitHub. The same number is in `package.json`. Fixes raise the last number.
**Why:** the tag always names code that people really use, and only the owner starts a release.

Since task 6.2 the workflow "Publish" does all of this in one run, also the check online. A version
that has a tag on another commit is never published again.

### 33. Every published version has its own number and notes
The owner asked for this on 31 December 2026. A change that goes online raises the version: the
last number for fixes, the middle one for something new, the first one for a big change. Notes say
in plain words what is different for the people who use the app. They are prepared with the change
and are part of the review, in `docs/release-notes.md`. **Why:** everyone can see which version is
running and what it brought.

The app shows its version and the notes. The number is written only in `package.json`, and the notes
only in `docs/release-notes.md`: the build takes both from there. `npm test` fails if they do not
fit together, or if the notes use Markdown that the app does not show.

The owner still approves each publication. That one approval covers publishing, the tag and the
release notes on GitHub, because they belong together.

### 34. Nobody goes first until someone is chosen
The setup screen starts without a choice, also after "New game", and a game cannot start without one.
The owner chose this on 1 January 2027. **Why:** a choice that is already there is easy to miss, and
then the game is saved with the wrong player going first. It costs one tap for each game.

### 35. The backend is for shared history, and the phone stays in charge
The owner chose this on 1 January 2027. It replaces decision 6 for the versions after this plan.
Games are saved on the phone first, and only finished games are sent. The plan is in
`docs/backend.md`. **Why:** a game night must not depend on a connection, and finished games hardly
change, so phones rarely disagree. Playing one game on several phones needs a much larger design.

### 36. A group has a secret code instead of accounts
The owner wants to start without a login. **Why:** it is the simplest way to keep a group's games
apart from everyone else's. The price: whoever has the code can read all games of the group.

### 37. Only the phone that added a game can change it
**Why:** two phones can then never change the same game differently, so nothing has to be merged.

### 38. Cloudflare Workers and D1, with Wrangler as the only new package
The owner approved the package `wrangler` on 1 January 2027. Signing up and putting the server online
still need his yes. **Why:** TypeScript on both sides, and no machine to maintain. The tools and the
limits are in `docs/backend.md`.

### 39. The server has its own folder and its own engineer
It is in `server/`, in the same repository, and Carl builds it. It may use `src/game/` and nothing
else from the app. The owner asked for Carl on 1 January 2027. **Why:** one set of game rules serves
both sides, and a change of the API and the app can be reviewed together.

### 40. The server checks the form of a game, and the phones check its rules
The owner chose this on 1 January 2027. `readGame` plays a game again event by event, and takes much
longer for long games: on his computer 0.7 ms for 200 events, and 156 ms for 5000. Checking only the
form takes 2 ms. **Why:** the free plan of Cloudflare allows 10 ms per request, and every phone does
the full check anyway. The price: someone with the group code can store a game that breaks the rules,
which the phones then show as damaged.

## Known risk

Data lives on one device, and the browser can delete it. Export exists from
version 1, and the app asks the browser for persistent storage.
