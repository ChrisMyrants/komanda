import { describe, expect, test } from "vitest";
import { createGame } from "./createGame";
import type { Game, GameEvent } from "./game";
import { readGame } from "./readGame";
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
} from "./testGame";

const newGame = expectGame(
  createGame(sampleNewGame({ players: samplePlayers(3) })),
);
const events = [
  sampleLifeChange({ amount: -3 }),
  sampleCommanderDamage(),
  samplePoisonChange(),
  sampleElimination({ playerId: "p1" }),
  sampleConcession({ playerId: "p2" }),
];

test.each([
  { name: "without events", game: newGame },
  {
    name: "with a win",
    game: addAll(newGame, ...events, sampleWin({ winnerId: "p3" })),
  },
  { name: "with a draw", game: addAll(newGame, sampleDraw()) },
])("reads a game $name, unchanged", ({ game }) => {
  const data: unknown = JSON.parse(JSON.stringify(game));

  expect(readGame(data)).toStrictEqual({ ok: true, game });
});

describe("data with a wrong shape is refused, and never throws", () => {
  test.each([undefined, null, 7, "game", [], {}])("%j", (data) => {
    expect(readGame(data)).toEqual({ ok: false, reason: "wrong-format" });
  });

  const fields = Object.keys(newGame) as (keyof Game)[];
  test.each(fields)("a game with a missing or wrong '%s'", (field) => {
    for (const value of [undefined, null, { wrong: true }]) {
      const data = { ...newGame, [field]: value };
      expect(readGame(data)).toEqual({ ok: false, reason: "wrong-format" });
    }
  });

  const player = newGame.players[0];
  test.each([
    null,
    { ...player, id: 1 },
    { ...player, name: undefined },
    { ...player, commanders: undefined },
    { ...player, commanders: [null] },
    { ...player, commanders: [{ id: "c", name: 1 }] },
    { ...player, commanders: [{ name: "c" }] },
  ])("the player %j", (wrong) => {
    const data = { ...newGame, players: [wrong, ...newGame.players.slice(1)] };
    expect(readGame(data)).toEqual({ ok: false, reason: "wrong-format" });
  });

  test.each([
    null,
    { ...sampleLifeChange(), type: "energy-change" },
    { ...sampleLifeChange(), id: undefined },
    { ...sampleLifeChange(), time: "now" },
    { ...sampleLifeChange(), playerId: undefined },
    { ...sampleLifeChange(), amount: "-3" },
    { ...samplePoisonChange(), amount: "2" },
    { ...sampleCommanderDamage(), playerId: undefined },
    { ...sampleCommanderDamage(), commanderId: undefined },
    { ...sampleCommanderDamage(), amount: "5" },
    { ...sampleElimination(), playerId: undefined },
    { ...sampleConcession(), playerId: undefined },
    { ...sampleWin(), winnerId: undefined },
    { ...sampleWin(), result: "unknown" },
    { ...sampleDraw(), winnerId: "p1" },
  ])("the event %j", (wrong) => {
    const data = { ...newGame, events: [wrong] };
    expect(readGame(data)).toEqual({ ok: false, reason: "wrong-format" });
  });
});

test("a game that breaks a rule of a new game is refused", () => {
  const players = samplePlayers(3).map((player) => ({ ...player, name: "A" }));

  expect(readGame({ ...newGame, players })).toEqual({
    ok: false,
    reason: "duplicate-player-name",
  });
});

test.each<{ reason: string; events: GameEvent[] }>([
  { reason: "invalid-amount", events: [sampleLifeChange({ amount: 0.5 })] },
  { reason: "unknown-player", events: [sampleElimination({ playerId: "x" })] },
  { reason: "duplicate-id", events: [sampleLifeChange(), sampleLifeChange()] },
  {
    reason: "player-out",
    events: [sampleElimination(), sampleLifeChange({ id: "event-2" })],
  },
  {
    reason: "game-ended",
    events: [sampleDraw(), sampleLifeChange({ id: "event-2" })],
  },
])("events that break a rule are refused: $reason", ({ reason, events }) => {
  expect(readGame({ ...newGame, events })).toEqual({ ok: false, reason });
});
