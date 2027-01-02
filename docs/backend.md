# Backend: shared history for a group

Status: plan. So far the server has groups and games, and runs only on one computer (8.2c). The owner
agreed on the goal on 1 January 2027.
The hosting is a proposal until the owner signs up for it. The answers of the owner are at the end.

## Goal

Everyone in a group sees the same past games and statistics on their own phone.
There is no login, and a game never needs a connection.

Not part of this: accounts, playing one game on several phones at once, unfinished games
on the server, and more than one group per phone.

## Overview

```
Phone A                         Server                        Phone B
game -> IndexedDB -> waiting -> API (Worker) -> D1 (SQL) ---> copy of the group's games
                     list                                     -> history, statistics
```

- The phone saves first, exactly as today. Sending comes later and can fail without harm.
- A finished game goes on a waiting list. The app sends it when there is a connection, and
  tries again at the next opening if that fails.
- Each phone asks for what changed since its last visit and keeps a copy for offline use.
- Statistics are calculated on the phone, never on the server.

## Groups and keys

| Key | Who has it | Allows |
|---|---|---|
| Group code | everyone in the group | see all games, add games |
| Phone key | one phone, made by the app | change or delete the games that this phone added |
| Recovery code | whoever made the group, kept outside the app | make another phone the maker of the group |

The phone that made the group can also delete any game of the group, and the group itself. The
server recognises it by its phone key.

All three are long random values. The server stores only a hash of them, a fingerprint that cannot
be turned back into the key. They are never sent in an address, because addresses end up in logs.

People join with a link, or by pasting the code. A QR code can come later. The link has the code after `#`,
a part that browsers do not send to the server. Pasting is needed because on an iPhone a link may
open in Safari, which does not share its storage with the installed app (decision 27).

If a code leaks, the group makes a new group, and each phone sends its own games again.

## API

| Request | Does |
|---|---|
| `POST /groups` | Makes a group. Its body is `{ "recoveryCode": "…" }` |
| `PUT /games/:id` | Adds a game, or replaces it with a newer revision |
| `GET /games?after=…` | What changed after that point, in parts, including deletions |
| `DELETE /games/:id` | Deletes the game and keeps only a marker with its ID |
| `DELETE /group` | Deletes the group with all its games, and keeps only the hash of its code |
| `PUT /group/maker` | Makes this phone the maker. Its body is `{ "recoveryCode": "…" }` |

Every request needs the group code, also `POST /groups`. Only `GET /health` needs no keys. Making a group,
adding, changing and deleting also need the phone key.

### Details

- **Keys** are 32 random bytes, written as 43 characters of base64url. The phone makes all of them, so
  repeating a request whose answer was lost does no harm. The server refuses any other form.
- **Headers:** `Authorization: Bearer <group code>` and `Komanda-Phone: <phone key>`. The recovery
  code is sent only in the body of `POST /groups` and `PUT /group/maker`.
- **Sending a game:** `{ "revision": 1, "version": 1, "game": {…}, "note": "…" }`. `version` is that of
  the saved records (decision 5). The game must be finished, and its ID the same as in the address.
  An ID has at most 100 characters, and `.` and `..` are not possible; the app uses 32. An empty note counts as no note.
- **Getting changes:** at most 20 and 3 MB per answer, as `{ "changes": […], "last": 42, "more": true }`. The
  next request asks with `after=42`, and the first one with `after=0`. A change is a game,
  `{ "id", "change", "revision", "version", "game", "note" }`, without `note` if there is none, or the
  marker of a deleted one, `{ "id", "change", "deleted": true }`. 3 MB are 3,000,000 bytes, not letters.
- **Size:** a request has at most 1.5 MB. A game of 5000 events (decision 22) has about 1 MB,
  one of 200 events 31 KB, and one row of the database holds 2 MB.
- **Other sites:** browsers may call the API only from the address of the app, and from
  `localhost` during development. This does not stop programs outside a browser.
- **Success** is `200 { "ok": true }` for every request that changes something, also when it is repeated.
  Only a repeated `DELETE /group` gets 410, which the phone takes as done.
- **Errors** are `{ "error": "<code>" }`, without keys, names or notes:

| Status | Meaning | The phone |
|---|---|---|
| 400 | `not-valid`: the request or the game is not valid | does not try again |
| 401 | `unknown-group`: there was never a group with this code | does not try again |
| 403 | `not-allowed`: this phone may not do that | does not try again |
| 404 | `not-found`: no such address | does not try again |
| 409 | `code-in-use`: this group code is already used with other keys | makes new keys |
| 410 | `game-deleted` or `group-deleted` | does not try again; for a group, see answer 8 |
| 413 | `too-large` | does not try again |
| 429, 5xx, no answer | Too many requests, or a problem, such as 500 `server-error` | tries again later |

## Rules

- **Sending twice is harmless.** Games have unique IDs, so a repeated request changes nothing.
- **Revisions.** The phone raises a number with every change of a finished game, such as its note.
  The server ignores a lower number, so a late request cannot bring back an old state.
- **Undoing the end of a game** leaves the last finished state on the server. It is replaced
  when the game ends again.
- **The order of changes** is a number that the server gives, not a time. Clocks of phones differ.
- **The recovery code always works.** If one phone takes over and then another, a late repeat from
  the first makes it the maker again. The server cannot tell it from a new request. The other phone
  can take over again, so this is accepted.
- **Deleted stays deleted.** The server refuses a game whose ID has a marker. Deleting a game that it
  does not know leaves a marker too, because the game may still be on its way. The hash of a deleted
  group's code stays too: a late request cannot make the group again, and phones can tell a deleted
  group from a wrong code. The code is random, so its hash says nothing about people.
- **The server is updated before the app** when the format of the games changes, because it refuses a
  version that it does not know.
- **The server checks the form of every upload** with `hasGameShape` from `src/game/`, that the game is
  finished, and its size. It does not play the game again: decision 40.
- **Downloaded games are checked in full** on the phone with `readGame`, as files are today. One that needs a
  newer version of the app is shown as such and not dropped.
- **Only what others need is sent:** the game and its note. `savedBy`, `putAside` and
  `winnerPutAside` stay on the phone.

## Data on the server

| Table | Fields |
|---|---|
| `groups` | id, hash of the code, hash of the phone key of its maker, hash of the recovery code, time made, last change number, which 8.2c adds (all empty after deletion, except the id and the hash of the code) |
| `games` | group, game ID, hash of the phone key, revision, change number, format version, game as JSON, note (after deletion only group, ID and change number) |

The game stays one piece of JSON. Splitting it into tables would repeat the rules of
`src/game/` in SQL, and the server never searches inside a game.

## Tools

| Part | Choice | Why |
|---|---|---|
| Language | TypeScript (strict) | The same as the app, and it can use `src/game/` |
| Runtime | Cloudflare Workers | See Hosting |
| Routes | Written by hand | Six requests do not need a framework |
| Database | D1, with plain SQL and migrations | Two tables do not need a layer on top |
| Keys | Web Crypto, part of the runtime | No package needed |
| Tests | Vitest, with the test server of Wrangler | Real requests against a real local database |
| Run and publish | Wrangler | Cloudflare's tool. It also works without an account on one computer |

The only new package is `wrangler`, for development. The owner approved it on 1 January 2027. Checked on 1 January 2027:
- Cloudflare's add-on for Vitest (0.23.0) needs Vitest 4, and this project uses Vitest 5. So the tests
  use `createTestHarness` from Wrangler, which works with any test runner.
- Cloudflare also has a newer tool, `cf`. Wrangler does everything that is needed here.

```
server/
  src/           the API: requests, checks, database
  migrations/    the steps that build the database, as SQL
  test/          tests with real requests
```

`server/` may import from `src/game/` and from nothing else in `src/`. Nothing in `src/` imports
from `server/`. The lint checks both. The empty file in `types/node/` keeps the types of Node.js, which
come with Wrangler, out of the app. Carl owns `server/`, and Mat owns `src/`.

## Hosting: proposed

Cloudflare Workers runs the API, and D1 is the SQL database. The app stays on GitHub Pages.

**Why:** TypeScript on both sides, so the game rules are shared, and no machine to maintain.

Limits of the free plan, read on Cloudflare's site on 1 January 2027:

| Limit | Free plan |
|---|---|
| Requests | 100,000 per day |
| Computing time | 10 ms per request |
| Rows read / written | 5 million / 100,000 per day |
| One database | 500 MB |
| One row | 2 MB |
| Going back to an earlier state | 7 days |

One group is far below the daily limits. The 10 ms matter: the server should check one game per
request, and send stored games on without reading them. Measured on the owner's
computer in 8.2c: less than 1 ms to send or get one usual game, 4.5 to 6.4 ms to send one of 5000
events, and 6 to 9 ms for a full answer of 3 MB. The first request after a start took up to 9 ms and
9.5 ms for these two. Cloudflare may be slower, so 8.6 measures it there.
When a daily limit is reached, requests fail, and the app must keep them waiting.

## Privacy and misuse

- Names of players and notes leave the phone. The app says so before someone joins or makes a
  group, and says what is sent.
- Without a group, nothing is sent.
- The code is the only protection: whoever has it can read everything in the group.
- Anyone on the internet can reach the API, so making groups and sending games need limits.

## Answers of the owner

Given on 1 January 2027:
1. Only the phone that made a group can delete it.
2. When someone joins, the app asks once whether to send the games from before, too.
3. The phone that made the group can also delete games that other phones added, for example when
   a phone is lost.
4. When someone leaves, the group's games disappear from that phone. The phone's own games stay.
5. A copy (decision 22) contains only the phone's own games.

6. Whoever makes a group gets a recovery code to keep in a safe place. With it, another phone can
   take the place of a lost one.
7. When someone leaves, the games they sent stay in the group, because others played in them too.
8. When a group was deleted, the other phones say so, remove the group's games and keep their own.

Given on 2 January 2027, with the first mock-up of the screens:

9. The phone that makes a group is also asked whether to send its older games.
10. Who said no can send them later, with a button on the group page.
11. If the code gets into the wrong hands, the app says to delete the old group and then to make a new
    one. The old code works until then, and a phone is in only one group. If nobody can manage the
    group any more, all leave and make a new one. The old games stay readable with the old code.
12. The recovery code and the group code are copied together, with one button, because a new phone
    needs both.

13. A phone that leaves forgets its phone key. If it joins again, it is a new phone for the group: it
    cannot change or delete the games that it sent before, and does not manage the group any more.
    The phone that manages the group can still delete those games.

Deleting a group can lose games for good: those of a phone that is lost, or that no longer has them,
exist only in the group. The app must say so before.
