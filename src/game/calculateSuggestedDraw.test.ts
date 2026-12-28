import { expect, test } from "vitest";
import { calculateSuggestedDraw } from "./calculateSuggestedDraw";
import { createGame } from "./createGame";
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
} from "./testGame";

const newGame = expectGame(
  createGame(sampleNewGame({ startingLife: 30, players: samplePlayers(3) })),
);

// One limit each, exactly reached.
const p1AtZero = sampleLifeChange({ playerId: "p1", amount: -30 });
const p2At21 = sampleCommanderDamage({
  playerId: "p2",
  commanderId: "p1-c1",
  amount: 21,
});
const p3At10 = samplePoisonChange({ playerId: "p3", amount: 10 });
const p3Out = sampleElimination({ playerId: "p3" });

test.each([
  { moment: "in a new game", events: [], expected: false },
  {
    moment: "with all 3 at a limit",
    events: [p1AtZero, p2At21, p3At10],
    expected: true,
  },
  {
    moment: "with all but one at a limit",
    events: [p1AtZero, p2At21],
    expected: false,
  },
  {
    moment: "with the last one just under the limit",
    events: [
      p1AtZero,
      p2At21,
      samplePoisonChange({ playerId: "p3", amount: 9 }),
    ],
    expected: false,
  },
  {
    moment: "with both players left at a limit, and one out who is not",
    events: [p1AtZero, p2At21, p3Out],
    expected: true,
  },
  {
    moment:
      "with one of the two players left at a limit, and one out who is too",
    events: [p1AtZero, p3At10, p3Out],
    expected: false,
  },
  {
    moment: "with one player left, at a limit",
    events: [p1AtZero, p3Out, sampleConcession({ playerId: "p2" })],
    expected: false,
  },
  {
    moment: "after the end",
    events: [p1AtZero, p2At21, p3At10, sampleDraw()],
    expected: false,
  },
])("a draw is suggested $moment: $expected", ({ events, expected }) => {
  expect(calculateSuggestedDraw(addAll(newGame, ...events))).toBe(expected);
});
