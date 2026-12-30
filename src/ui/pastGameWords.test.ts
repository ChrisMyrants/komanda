import { expect, test } from "vitest";
import { createGame } from "../game/createGame";
import type { GameEvent } from "../game/game";
import {
  addAll,
  expectGame,
  sampleConcession,
  sampleDraw,
  sampleNewGame,
  samplePlayers,
  sampleWin,
} from "../game/testGame";
import type { PastGame } from "../storage/gameStorage";
import { createDateFormat } from "./formatDate";
import { describePastGame } from "./pastGameWords";

const inRome = createDateFormat("Europe/Rome");
const startedAt = Date.UTC(2026, 11, 30, 20, 30);

function past(...events: GameEvent[]): PastGame {
  const newGame = sampleNewGame({ startedAt, players: samplePlayers(3) });
  const game = addAll(expectGame(createGame(newGame)), ...events);
  return { type: "game", id: game.id, startedAt, game };
}

test.each([
  ["a win", past(sampleWin({ winnerId: "p2" })), "Player 2 won"],
  ["a draw", past(sampleConcession(), sampleDraw()), "Draw"],
  ["no end", past(sampleConcession()), "Not finished"],
])(
  "a line shows the date, the result and the players: %s",
  (_, game, words) => {
    expect(describePastGame(game, inRome)).toEqual({
      date: "30 Dec 2026, 21:30",
      result: words,
      players: "Player 1, Player 2, Player 3",
    });
  },
);

test("a line of a game that cannot be read shows its date, if there is one", () => {
  const unreadable = {
    type: "unreadable",
    id: "game-1",
    reason: "damaged",
  } as const;
  expect(describePastGame({ ...unreadable, startedAt }, inRome)).toEqual({
    date: "30 Dec 2026, 21:30",
    result: "Cannot be opened",
    players: "",
  });
  expect(
    describePastGame({ ...unreadable, startedAt: undefined }, inRome).date,
  ).toBe("Unknown date");
});

test("a date uses the time zone, and midnight is 00", () => {
  const midnightInRome = Date.UTC(2026, 0, 4, 23, 5);
  expect(inRome(midnightInRome)).toBe("5 Jan 2026, 00:05");
  expect(createDateFormat("America/New_York")(midnightInRome)).toBe(
    "4 Jan 2026, 18:05",
  );
});
