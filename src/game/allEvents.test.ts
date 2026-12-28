import { describe, expect, test } from "vitest";
import { addEvent } from "./addEvent";
import { calculateCommanderDamage } from "./calculateCommanderDamage";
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
  samplePoisonChange,
} from "./testGame";

/** What must hold for a game with all types of event together. */

function gameWithAllTypes(): Game {
  return addAll(
    expectGame(createGame(sampleNewGame())),
    sampleLifeChange({ playerId: "p1", amount: -3 }),
    sampleCommanderDamage({ playerId: "p1", amount: 5 }),
    samplePoisonChange({ playerId: "p1", amount: 2 }),
  );
}

test("the game and its totals are the same after JSON and back", () => {
  const game = gameWithAllTypes();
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
    const game = gameWithAllTypes();

    expect(addEvent(game, event).ok).toBe(false);
    expect(game).toEqual(gameWithAllTypes());
  });
});
