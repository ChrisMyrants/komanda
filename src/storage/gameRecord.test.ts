import { expect, test } from "vitest";
import { createGame } from "../game/createGame";
import {
  addAll,
  expectGame,
  sampleLifeChange,
  sampleNewGame,
} from "../game/testGame";
import { createRecord, readRecord } from "./gameRecord";
import type { SavedGame } from "./gameStorage";

const saved: SavedGame = {
  game: addAll(expectGame(createGame(sampleNewGame())), sampleLifeChange()),
  putAside: ['["p1","life"]'],
  winnerPutAside: true,
};
const record = createRecord(saved, 7, "tab");

test("a good record gives back the same game and its revision", () => {
  const data: unknown = JSON.parse(JSON.stringify(record));

  expect(record.version).toBe(1);
  expect(readRecord(data)).toStrictEqual({ ok: true, saved, revision: 7 });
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
  { ...record, revision: "7" },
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
