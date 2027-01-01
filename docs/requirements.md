# Requirements: version 1

## Purpose

One phone on the table keeps score for a Commander game. When the game ends,
the result is saved, so history and statistics need almost no typing.

## Included

### Setup
- 2 to 6 players. Starting life is 40 by default and can be changed.
- Each player has a name and one or two commanders (two covers Partner and similar rules).
- Choose who goes first, by hand or at random.
- Names and commanders used before are suggested.

### Game
- Large buttons to change each player's life, readable from across the table.
- Commander damage, counted separately for each commander. It also lowers life.
- Poison counters.
- Undo, and a list of everything that happened.
- The screen stays on where the browser allows it.

### Elimination
- The app suggests eliminating a player at 0 life or less, at 21 or more combat
  damage from a single commander, or at 10 or more poison counters.
- A player can also concede.
- Someone always confirms, because some cards change these rules.
- An elimination can be undone.

### End of game
- Winner or draw, final standings, optional note.

### History and statistics
- List of past games, with details.
- Win rate by player and by commander, always shown with the number of games.
- A game can be deleted, after a confirmation.

### Data
- Works offline after the first visit.
- An interrupted game can be resumed.
- Export all data to a file, and import it again without creating duplicates.

## Not included

Accounts, sync between devices, a server, card search or images, tournament
timers, best-of-three matches, app store versions.

## After version 1

- The app shows which version is running, and the notes of every release.

- Planned: a group shares its past games and statistics between phones, without a login. Playing
  works the same without a connection or without a group. See `docs/backend.md`.

## Done means

- A four-player game can be played from setup to saved result on a phone.
- Closing the app in the middle of a game loses nothing.
- It has been used in at least one real game night.

The owner released 1.0.0 before the last point was met. It is still open.
