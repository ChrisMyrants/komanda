import { expect, test } from "vitest";
import { calculateLimitsReached } from "../game/calculateEliminationSuggestions";
import { calculateHistory } from "../game/calculateHistory";
import { createGame } from "../game/createGame";
import type { GameEvent } from "../game/game";
import {
  addAll,
  expectGame,
  sampleCommanderDamage,
  sampleConcession,
  sampleDraw,
  sampleElimination,
  sampleLifeChange,
  sampleNewGame,
  samplePoisonChange,
  sampleWin,
} from "../game/testGame";
import {
  describeEntry,
  describeEvent,
  describeOut,
  describeReasons,
  signed,
} from "./eventWords";

const newGame = expectGame(createGame(sampleNewGame()));

// Life starts at 40. "p2-c1" is the commander of player 2.
test.each<[string, string, GameEvent[]]>([
  ["Player 1 loses 3", ", now at 37", [sampleLifeChange({ amount: -3 })]],
  ["Player 1 gains 2", ", now at 42", [sampleLifeChange({ amount: 2 })]],
  [
    "Player 1 takes 5 from Commander 2",
    ", now at 35",
    [sampleCommanderDamage({ amount: 5 })],
  ],
  ["Player 1 gets 2 poison", ", now at 2", [samplePoisonChange()]],
  [
    "Player 1 loses 1 poison",
    ", now at 1",
    [samplePoisonChange(), samplePoisonChange({ amount: -1 })],
  ],
  ["Player 1 is eliminated", "", [sampleElimination()]],
  ["Player 1 concedes", "", [sampleConcession()]],
  ["Player 3 wins the game", "", [sampleWin({ winnerId: "p3" })]],
  ["The game ends in a draw", "", [sampleDraw()]],
])("%s%s", (words, total, events) => {
  const game = addAll(newGame, ...events);
  const entry = calculateHistory(game).at(-1)!;

  expect(describeEvent(game, entry.event)).toBe(words);
  expect(describeEntry(game, entry)).toBe(words + total);
});

test("a waiting sum shows its sign", () => {
  expect(signed(-7)).toBe("-7");
  expect(signed(2)).toBe("+2");
});

test("the reasons to be out are said with their numbers", () => {
  const game = addAll(
    newGame,
    sampleCommanderDamage({ commanderId: "p2-c1", amount: 21 }),
    sampleCommanderDamage({ commanderId: "p1-c1", amount: 22 }),
    samplePoisonChange({ amount: 10 }),
  );

  expect(describeReasons(game, calculateLimitsReached(game)[0])).toEqual([
    "-3 life",
    "22 damage from Commander 1 (Player 1)",
    "21 damage from Commander 2 (Player 2)",
    "10 poison counters",
  ]);
});

test("the area says how a player left the game", () => {
  const game = addAll(
    newGame,
    sampleElimination({ playerId: "p2" }),
    sampleConcession({ playerId: "p3" }),
  );

  expect(["p1", "p2", "p3"].map((id) => describeOut(game, id))).toEqual([
    undefined,
    "Out",
    "Conceded",
  ]);
});
