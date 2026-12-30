import { expect, test } from "vitest";
import { createGame } from "../game/createGame";
import {
  addAll,
  expectGame,
  sampleLifeChange,
  sampleNewGame,
} from "../game/testGame";
import {
  createRecord,
  readPastGame,
  readRecord,
  sortNewestFirst,
} from "./gameRecord";
import type { SavedGame } from "./gameStorage";

const saved: SavedGame = {
  game: addAll(expectGame(createGame(sampleNewGame())), sampleLifeChange()),
  putAside: ['["p1","life"]'],
  winnerPutAside: true,
};
const record = createRecord(saved, "tab");

test("a good record gives back the same game", () => {
  const data: unknown = JSON.parse(JSON.stringify(record));

  expect(record.version).toBe(1);
  expect(readRecord(data)).toStrictEqual({ ok: true, saved });
});

test.each([
  undefined,
  null,
  "text",
  {},
  { ...record, version: undefined },
  { ...record, version: 0 },
  { ...record, version: "2" },
  { ...record, id: "another-game" },
  { ...record, savedBy: undefined },
  { ...record, putAside: undefined },
  { ...record, putAside: [1] },
  { ...record, winnerPutAside: "yes" },
  { ...record, game: undefined },
  { ...record, game: { ...saved.game, players: "Anna" } },
  // The right shape, but against the rules of the game.
  {
    ...record,
    game: { ...saved.game, events: [sampleLifeChange({ amount: 0 })] },
  },
])("a damaged record is refused, and never throws: %#", (data) => {
  expect(readRecord(data)).toEqual({ ok: false, reason: "damaged" });
});

test("a record from a newer version says so, whatever else is in it", () => {
  const newer = { ok: false, reason: "newer-version" };

  expect(readRecord({ ...record, version: 2 })).toEqual(newer);
  expect(readRecord({ version: 2, match: "unknown" })).toEqual(newer);
});

/** A record with this start, for the list. */
function startedAt(id: string, time: unknown) {
  return { ...record, id, game: { ...saved.game, id, startedAt: time } };
}

test("the list has a line for every record, also for a damaged one", () => {
  const { game } = saved;
  expect(readPastGame(record)).toStrictEqual({
    type: "game",
    id: game.id,
    startedAt: game.startedAt,
    game,
  });

  const unreadable = { type: "unreadable", id: game.id };
  const withTime = { ...unreadable, startedAt: game.startedAt };
  expect(readPastGame({ ...record, savedBy: 1 })).toEqual({
    ...withTime,
    reason: "damaged",
  });
  expect(readPastGame({ ...record, version: 2 })).toEqual({
    ...withTime,
    reason: "newer-version",
  });
});

test.each([undefined, null, "text", { startedAt: "1" }, { startedAt: 1e300 }])(
  "a line without a time that can be read: %#",
  (game) => {
    expect(readPastGame({ ...record, game })).toEqual({
      type: "unreadable",
      id: record.id,
      startedAt: undefined,
      reason: "damaged",
    });
  },
);

test("the list is sorted by the start, newest first, and without a time last", () => {
  const records = [
    startedAt("old", 1000),
    { id: "nothing" },
    startedAt("newest", 3000),
    { ...startedAt("newer version", 2000), version: 2 },
    startedAt("wrong time", "4000"),
  ];
  const ids = sortNewestFirst(records).map((data) => readPastGame(data).id);
  expect(ids).toEqual([
    "newest",
    "newer version",
    "old",
    "nothing",
    "wrong time",
  ]);
});
