import { describe, expect, test } from "vitest";
import { addEvent } from "./addEvent";
import { calculateCommanderDamage } from "./calculateCommanderDamage";
import { calculateEliminationSuggestions } from "./calculateEliminationSuggestions";
import { calculateHistory } from "./calculateHistory";
import { calculateLife } from "./calculateLife";
import { calculatePoison } from "./calculatePoison";
import { calculateStandings } from "./calculateStandings";
import { calculateSuggestedWinner } from "./calculateSuggestedWinner";
import { calculateTotals } from "./calculateTotals";
import { createGame } from "./createGame";
import type { Game } from "./game";
import {
  addAll,
  expectGame,
  sampleCommanderDamage,
  sampleConcession,
  sampleDraw,
  sampleElimination,
  sampleLifeChange,
  sampleNewGame,
  samplePlayers,
  samplePoisonChange,
  sampleWin,
  shortTotals,
} from "./testGame";

/** What must hold for a game with all types of event together. */

/** Has one event of each type that changes the totals. */
function gameWithTotals(): Game {
  return addAll(
    expectGame(createGame(sampleNewGame())),
    sampleLifeChange({ playerId: "p1", amount: -3 }),
    sampleCommanderDamage({ playerId: "p1", amount: 5 }),
    samplePoisonChange({ playerId: "p1", amount: 2 }),
  );
}

test("the game and its totals are the same after JSON and back", () => {
  const game = gameWithTotals();
  const loaded = JSON.parse(JSON.stringify(game)) as Game;

  expect(loaded).toStrictEqual(game);
  expect(calculateLife(loaded)).toEqual(calculateLife(game));
  expect(calculateCommanderDamage(loaded)).toEqual(
    calculateCommanderDamage(game),
  );
  expect(calculatePoison(loaded)).toEqual(calculatePoison(game));
});

describe("a refused event leaves the game unchanged", () => {
  test.each([
    sampleLifeChange({ id: "next", amount: 0 }),
    sampleCommanderDamage({ id: "next", amount: 0 }),
    samplePoisonChange({ id: "next", amount: -3 }),
  ])("$type", (event) => {
    const game = gameWithTotals();

    expect(addEvent(game, event).ok).toBe(false);
    expect(game).toEqual(gameWithTotals());
  });
});

describe.each([
  { name: "elimination", event: sampleElimination({ id: "next" }) },
  { name: "concession", event: sampleConcession({ id: "next" }) },
  { name: "win", event: sampleWin({ id: "next" }) },
  { name: "draw", event: sampleDraw({ id: "next" }) },
])("after the event for $name", ({ event }) => {
  const before = gameWithTotals();
  const after = expectGame(addEvent(before, event));

  test("life, poison and commander damage are the same as before", () => {
    expect(shortTotals(calculateTotals(after))).toEqual({
      life: [32, 40, 40, 40, 40, 40],
      poison: [2, 0, 0, 0, 0, 0],
      damage: ["p2-c1 > p1: 5"],
    });
  });

  test("the history has the event at the end, with the same totals", () => {
    expect(calculateHistory(after)).toEqual([
      ...calculateHistory(before),
      { event, totals: calculateTotals(before) },
    ]);
  });
});

// The moments show a suggestion, a suggested winner and the standings.
// There is no single moment that has them all.
describe("a game that goes through all six types is the same after JSON", () => {
  const players = samplePlayers(3);
  const events = [
    sampleLifeChange({ playerId: "p1", amount: -3 }),
    samplePoisonChange({ playerId: "p2", amount: 10 }),
    sampleCommanderDamage({ playerId: "p3", amount: 21 }),
    sampleElimination({ playerId: "p2" }),
    sampleConcession({ playerId: "p3" }),
  ];

  test.each([
    { moment: "with a suggestion", events: events.slice(0, 4) },
    { moment: "with a suggested winner", events },
    { moment: "after a win", events: [...events, sampleWin()] },
    { moment: "after a draw", events: [...events, sampleDraw()] },
  ])("$moment", ({ events }) => {
    const newGame = expectGame(createGame(sampleNewGame({ players })));
    const game = addAll(newGame, ...events);
    const loaded = JSON.parse(JSON.stringify(game)) as Game;

    expect(loaded).toStrictEqual(game);
    expect(resultsOf(loaded)).toStrictEqual(resultsOf(game));
  });

  function resultsOf(game: Game) {
    return {
      totals: calculateTotals(game),
      suggestions: calculateEliminationSuggestions(game),
      suggestedWinner: calculateSuggestedWinner(game),
      standings: calculateStandings(game),
    };
  }
});
