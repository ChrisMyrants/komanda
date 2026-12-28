import { expect, test } from "vitest";
import { calculateSuggestedWinner } from "./calculateSuggestedWinner";
import { createGame } from "./createGame";
import {
  addAll,
  expectGame,
  sampleConcession,
  sampleDraw,
  sampleElimination,
  sampleNewGame,
  samplePlayers,
  sampleWin,
} from "./testGame";

const newGame = expectGame(
  createGame(sampleNewGame({ players: samplePlayers(3) })),
);
const twoLeft = [sampleElimination({ playerId: "p1" })];
const oneLeft = [...twoLeft, sampleConcession({ playerId: "p3" })];

test.each([
  { moment: "in a new game", events: [], winner: undefined },
  { moment: "with 2 left", events: twoLeft, winner: undefined },
  { moment: "with 1 left", events: oneLeft, winner: "p2" },
  {
    moment: "after a win",
    events: [...oneLeft, sampleWin({ winnerId: "p2" })],
    winner: undefined,
  },
  {
    moment: "after a draw",
    events: [...oneLeft, sampleDraw()],
    winner: undefined,
  },
])("$moment it is $winner", ({ events, winner }) => {
  expect(calculateSuggestedWinner(addAll(newGame, ...events))).toBe(winner);
});
