import { expect, test } from "vitest";
import { calculatePoison } from "./calculatePoison";
import { createGame } from "./createGame";
import type { Game } from "./game";
import {
  addAll,
  expectGame,
  sampleCommanderDamage,
  sampleLifeChange,
  sampleNewGame,
  samplePlayers,
  samplePoisonChange,
} from "./testGame";

function newGame(playerCount: number): Game {
  const players = samplePlayers(playerCount);
  return expectGame(createGame(sampleNewGame({ players })));
}

test("a new game with 2 players has 0 for every player", () => {
  expect(calculatePoison(newGame(2))).toEqual(
    new Map([
      ["p1", 0],
      ["p2", 0],
    ]),
  );
});

test("a new game with 6 players has 0 for every player", () => {
  expect(calculatePoison(newGame(6))).toEqual(
    new Map([
      ["p1", 0],
      ["p2", 0],
      ["p3", 0],
      ["p4", 0],
      ["p5", 0],
      ["p6", 0],
    ]),
  );
});

test("adds up the changes of each player, and ignores other events", () => {
  const game = addAll(
    newGame(6),
    samplePoisonChange({ playerId: "p1", amount: 5 }),
    samplePoisonChange({ playerId: "p4", amount: 1 }),
    samplePoisonChange({ playerId: "p1", amount: -2 }),
    samplePoisonChange({ playerId: "p6", amount: 4 }),
    sampleLifeChange({ playerId: "p1", amount: 7 }),
    sampleCommanderDamage({ playerId: "p1", amount: 8 }),
  );
  expect(calculatePoison(game)).toEqual(
    new Map([
      ["p1", 3],
      ["p2", 0],
      ["p3", 0],
      ["p4", 1],
      ["p5", 0],
      ["p6", 4],
    ]),
  );
});

// 10 matters for elimination, but the total simply goes on.
test.each([9, 10, 11])("can be %i", (total) => {
  const game = addAll(
    newGame(6),
    samplePoisonChange({ amount: 8 }),
    samplePoisonChange({ amount: total - 8 }),
  );
  expect(calculatePoison(game).get("p1")).toBe(total);
});
