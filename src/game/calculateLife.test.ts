import { describe, expect, test } from "vitest";
import { addEvent } from "./addEvent";
import { calculateLife } from "./calculateLife";
import { createGame } from "./createGame";
import type { Game, LifeChangeEvent } from "./game";
import {
  addAll,
  expectGame,
  sampleCommanderDamage,
  sampleLifeChange,
  sampleNewGame,
  samplePoisonChange,
} from "./testGame";

type Change = Pick<LifeChangeEvent, "playerId" | "amount">;

/** A game with six players and a starting life of 40, after these changes. */
function gameWithChanges(...changes: Change[]): Game {
  const newGame = expectGame(createGame(sampleNewGame({ startingLife: 40 })));
  return changes.reduce(
    (game, change, index) =>
      expectGame(
        addEvent(game, sampleLifeChange({ id: `event-${index}`, ...change })),
      ),
    newGame,
  );
}

test("every player begins with the starting life", () => {
  const game = expectGame(createGame(sampleNewGame({ startingLife: 25 })));
  expect(calculateLife(game)).toEqual(
    new Map([
      ["p1", 25],
      ["p2", 25],
      ["p3", 25],
      ["p4", 25],
      ["p5", 25],
      ["p6", 25],
    ]),
  );
});

test("adds up the changes of each player separately", () => {
  const game = gameWithChanges(
    { playerId: "p1", amount: -3 },
    { playerId: "p4", amount: 4 },
    { playerId: "p1", amount: 5 },
    { playerId: "p6", amount: -7 },
    { playerId: "p1", amount: -10 },
    { playerId: "p6", amount: 1 },
  );
  expect(calculateLife(game)).toEqual(
    new Map([
      ["p1", 32],
      ["p2", 40],
      ["p3", 40],
      ["p4", 44],
      ["p5", 40],
      ["p6", 34],
    ]),
  );
});

describe.each(["p1", "p4", "p6"])("life of player '%s' of six", (playerId) => {
  test.each([
    { amount: -39, life: 1 },
    { amount: -40, life: 0 },
    { amount: -41, life: -1 },
  ])("can be $life", ({ amount, life }) => {
    const game = gameWithChanges({ playerId, amount });
    expect(calculateLife(game).get(playerId)).toBe(life);
  });

  test("can go up again from below 0", () => {
    const game = gameWithChanges(
      { playerId, amount: -45 },
      { playerId, amount: 7 },
    );
    expect(calculateLife(game).get(playerId)).toBe(2);
  });
});

test("commander damage lowers the life of the player who takes it", () => {
  const game = addAll(
    gameWithChanges(),
    sampleCommanderDamage({ commanderId: "p2-c1", playerId: "p4", amount: 5 }),
  );
  expect(calculateLife(game)).toEqual(
    new Map([
      ["p1", 40],
      ["p2", 40],
      ["p3", 40],
      ["p4", 35],
      ["p5", 40],
      ["p6", 40],
    ]),
  );
});

test("poison does not change life", () => {
  const game = addAll(
    gameWithChanges(),
    samplePoisonChange({ playerId: "p1", amount: 4 }),
    samplePoisonChange({ playerId: "p1", amount: -1 }),
  );
  expect(calculateLife(game)).toEqual(calculateLife(gameWithChanges()));
});

test("all three types of event together give the right life", () => {
  const game = addAll(
    gameWithChanges(),
    sampleLifeChange({ playerId: "p1", amount: -3 }),
    samplePoisonChange({ playerId: "p1", amount: 6 }),
    sampleCommanderDamage({ playerId: "p1", amount: 7 }),
    sampleLifeChange({ playerId: "p1", amount: 5 }),
  );
  expect(calculateLife(game).get("p1")).toBe(35);
});

test("life is the same after the game is turned into JSON and back", () => {
  const game = gameWithChanges(
    { playerId: "p1", amount: -3 },
    { playerId: "p6", amount: 5 },
  );
  const loaded = JSON.parse(JSON.stringify(game)) as Game;
  expect(calculateLife(loaded)).toEqual(calculateLife(game));
});
