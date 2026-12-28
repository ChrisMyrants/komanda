import { expect, test } from "vitest";
import { calculateCommanderDamage } from "./calculateCommanderDamage";
import { calculateHistory } from "./calculateHistory";
import { calculateLife } from "./calculateLife";
import { calculatePoison } from "./calculatePoison";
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
  shortTotals,
} from "./testGame";
import { undoLastEvent } from "./undoLastEvent";

const newGame = expectGame(
  createGame(sampleNewGame({ players: samplePlayersWithTwoCommanders(6) })),
);

const game = addAll(
  newGame,
  sampleLifeChange({ playerId: "p1", amount: -3 }),
  sampleCommanderDamage({ commanderId: "p2-c2", playerId: "p4", amount: 5 }),
  samplePoisonChange({ playerId: "p6", amount: 4 }),
  sampleCommanderDamage({ commanderId: "p2-c2", playerId: "p4", amount: 2 }),
  samplePoisonChange({ playerId: "p6", amount: -1 }),
  sampleLifeChange({ playerId: "p1", amount: 1 }),
);

test("a new game has an empty history", () => {
  expect(calculateHistory(newGame)).toEqual([]);
});

test("lists every event in order", () => {
  expect(calculateHistory(game).map(({ event }) => event)).toEqual(game.events);
});

// Worked out by hand, so that the test does not repeat the code it checks.
test("gives the totals of all players right after each event", () => {
  const history = calculateHistory(game);

  expect(history.map(({ totals }) => shortTotals(totals))).toEqual([
    {
      life: [37, 40, 40, 40, 40, 40],
      poison: [0, 0, 0, 0, 0, 0],
      damage: [],
    },
    {
      life: [37, 40, 40, 35, 40, 40],
      poison: [0, 0, 0, 0, 0, 0],
      damage: ["p2-c2 > p4: 5"],
    },
    {
      life: [37, 40, 40, 35, 40, 40],
      poison: [0, 0, 0, 0, 0, 4],
      damage: ["p2-c2 > p4: 5"],
    },
    {
      life: [37, 40, 40, 33, 40, 40],
      poison: [0, 0, 0, 0, 0, 4],
      damage: ["p2-c2 > p4: 7"],
    },
    {
      life: [37, 40, 40, 33, 40, 40],
      poison: [0, 0, 0, 0, 0, 3],
      damage: ["p2-c2 > p4: 7"],
    },
    {
      life: [38, 40, 40, 33, 40, 40],
      poison: [0, 0, 0, 0, 0, 3],
      damage: ["p2-c2 > p4: 7"],
    },
  ]);
});

test("keeps the order of adding when the last event has the earliest time", () => {
  const game = addAll(
    newGame,
    sampleLifeChange({ time: 3000, amount: -1 }),
    sampleLifeChange({ time: 2000, amount: -2 }),
    sampleLifeChange({ time: 1000, amount: -4 }),
  );
  const history = calculateHistory(game);

  expect(history.map(({ event }) => event.time)).toEqual([3000, 2000, 1000]);
  expect(history.map(({ totals }) => totals.life.get("p1"))).toEqual([
    39, 37, 33,
  ]);
});

test("the last entry has the current totals of the game", () => {
  expect(calculateHistory(game).at(-1)?.totals).toEqual({
    life: calculateLife(game),
    poison: calculatePoison(game),
    commanderDamage: calculateCommanderDamage(game),
  });
});

test("an undone event is no longer in the history", () => {
  const undone = expectGame(undoLastEvent(game));

  expect(calculateHistory(undone)).toEqual(calculateHistory(game).slice(0, -1));
});

test("is the same after JSON and back", () => {
  const loaded = JSON.parse(JSON.stringify(game)) as Game;

  expect(calculateHistory(loaded)).toEqual(calculateHistory(game));
});
