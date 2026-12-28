import { expect, test } from "vitest";
import { addEvent } from "./addEvent";
import { calculateLife } from "./calculateLife";
import { createGame } from "./createGame";
import type { Game } from "./game";
import { expectGame, sampleLifeChange, sampleNewGame } from "./testGame";

/** A game with a starting life of 40, where player 1 had these life changes. */
function gameWithChanges(...amounts: number[]): Game {
  const newGame = expectGame(createGame(sampleNewGame({ startingLife: 40 })));
  return amounts.reduce(
    (game, amount, index) =>
      expectGame(
        addEvent(game, sampleLifeChange({ id: `event-${index}`, amount })),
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
    ]),
  );
});

test("adds up the changes of each player separately", () => {
  const game = expectGame(
    addEvent(
      gameWithChanges(-3, 5, -10),
      sampleLifeChange({ id: "other", playerId: "p2", amount: 4 }),
    ),
  );
  expect(calculateLife(game)).toEqual(
    new Map([
      ["p1", 32],
      ["p2", 44],
    ]),
  );
});

test.each([
  { change: -39, life: 1 },
  { change: -40, life: 0 },
  { change: -41, life: -1 },
])("life can be $life", ({ change, life }) => {
  expect(calculateLife(gameWithChanges(change)).get("p1")).toBe(life);
});

test("life can go up again from below 0", () => {
  expect(calculateLife(gameWithChanges(-45, 7)).get("p1")).toBe(2);
});

test("life is the same after the game is turned into JSON and back", () => {
  const game = gameWithChanges(-3, 5);
  const loaded = JSON.parse(JSON.stringify(game)) as Game;
  expect(calculateLife(loaded)).toEqual(calculateLife(game));
});
