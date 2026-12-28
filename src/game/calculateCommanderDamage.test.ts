import { describe, expect, test } from "vitest";
import { calculateCommanderDamage } from "./calculateCommanderDamage";
import { createGame } from "./createGame";
import type { Game } from "./game";
import {
  addAll,
  expectGame,
  sampleCommanderDamage,
  sampleLifeChange,
  sampleNewGame,
  samplePlayersWithTwoCommanders,
  samplePoisonChange,
} from "./testGame";

/** A new game where every player has two commanders. */
function newGame(playerCount: number): Game {
  const players = samplePlayersWithTwoCommanders(playerCount);
  return expectGame(createGame(sampleNewGame({ players })));
}

/**
 * Lists only the damage above 0, as "commander > player: amount". The tests can
 * then compare the whole game, and notice damage that lands in a wrong place.
 */
function damageIn(game: Game): string[] {
  return [...calculateCommanderDamage(game)].flatMap(([playerId, damage]) =>
    [...damage]
      .filter(([, amount]) => amount !== 0)
      .map(
        ([commanderId, amount]) => `${commanderId} > ${playerId}: ${amount}`,
      ),
  );
}

test("a new game with 2 players has 0 for every player and commander", () => {
  const zeros = new Map([
    ["p1-c1", 0],
    ["p1-c2", 0],
    ["p2-c1", 0],
    ["p2-c2", 0],
  ]);
  expect(calculateCommanderDamage(newGame(2))).toEqual(
    new Map([
      ["p1", zeros],
      ["p2", zeros],
    ]),
  );
});

test("a new game with 6 players has 0 for every player and commander", () => {
  const playerIds = ["p1", "p2", "p3", "p4", "p5", "p6"];
  const zeros = new Map(
    playerIds.flatMap((id) => [
      [`${id}-c1`, 0],
      [`${id}-c2`, 0],
    ]),
  );
  expect(calculateCommanderDamage(newGame(6))).toEqual(
    new Map(playerIds.map((id) => [id, zeros])),
  );
});

describe.each(["p1", "p4", "p6"])("damage taken by '%s' of six", (playerId) => {
  test.each([
    { from: "a first commander", commanderId: "p2-c1" },
    { from: "a second commander", commanderId: "p2-c2" },
    { from: "their own commander", commanderId: `${playerId}-c1` },
  ])("from $from", ({ commanderId }) => {
    const game = addAll(
      newGame(6),
      sampleCommanderDamage({ commanderId, playerId, amount: 5 }),
    );
    expect(damageIn(game)).toEqual([`${commanderId} > ${playerId}: 5`]);
  });
});

test("adds up the hits of one commander, and keeps all others apart", () => {
  const game = addAll(
    newGame(6),
    sampleCommanderDamage({ commanderId: "p2-c1", playerId: "p1", amount: 3 }),
    sampleCommanderDamage({ commanderId: "p2-c2", playerId: "p1", amount: 6 }),
    sampleCommanderDamage({ commanderId: "p2-c1", playerId: "p4", amount: 7 }),
    sampleCommanderDamage({ commanderId: "p2-c1", playerId: "p1", amount: 4 }),
  );
  expect(damageIn(game)).toEqual([
    "p2-c1 > p1: 7",
    "p2-c2 > p1: 6",
    "p2-c1 > p4: 7",
  ]);
});

// 21 matters for elimination, but the total simply goes on.
test.each([20, 21, 22])("can be %i", (total) => {
  const game = addAll(
    newGame(6),
    sampleCommanderDamage({ amount: 19 }),
    sampleCommanderDamage({ amount: total - 19 }),
  );
  expect(damageIn(game)).toEqual([`p2-c1 > p1: ${total}`]);
});

test("does not count other events", () => {
  const game = addAll(
    newGame(6),
    sampleLifeChange({ amount: -5 }),
    samplePoisonChange(),
  );
  expect(damageIn(game)).toEqual([]);
});
