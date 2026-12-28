import { describe, expect, test } from "vitest";
import { addEvent } from "./addEvent";
import { calculateEliminationSuggestions } from "./calculateEliminationSuggestions";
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
  samplePoisonChange,
  sampleWin,
  shortTotals,
} from "./testGame";
import { undoLastEvent } from "./undoLastEvent";

const newGame = expectGame(createGame(sampleNewGame()));
const nothingToUndo = { ok: false, reason: "nothing-to-undo" };

/** A new copy every time, to compare with a game that must not change. */
function gameWithAllTypes(): Game {
  return addAll(
    newGame,
    sampleLifeChange({ playerId: "p1", amount: -3 }),
    sampleCommanderDamage({
      commanderId: "p2-c1",
      playerId: "p1",
      amount: 5,
    }),
    samplePoisonChange({ playerId: "p1", amount: 2 }),
  );
}

/** One more event of each type, for a player who already has other totals. */
const nextEvents = [
  sampleLifeChange({ id: "next", playerId: "p1", amount: -4 }),
  sampleCommanderDamage({
    id: "next",
    commanderId: "p2-c1",
    playerId: "p1",
    amount: 6,
  }),
  samplePoisonChange({ id: "next", playerId: "p1", amount: 1 }),
];

describe.each(nextEvents)("undo of a $type event", (event) => {
  const before = gameWithAllTypes();
  const after = expectGame(addEvent(before, event));

  test("gives the game from before the event", () => {
    expect(undoLastEvent(after)).toStrictEqual({ ok: true, game: before });
  });

  test("brings back all totals", () => {
    const undone = expectGame(undoLastEvent(after));

    expect(shortTotals(calculateTotals(undone))).toEqual({
      life: [32, 40, 40, 40, 40, 40],
      poison: [2, 0, 0, 0, 0, 0],
      damage: ["p2-c1 > p1: 5"],
    });
  });

  test("leaves the old game unchanged", () => {
    undoLastEvent(after);

    expect(after).toStrictEqual({
      ...newGame,
      events: [...gameWithAllTypes().events, event],
    });
  });
});

test("can be repeated until no events are left, and is then refused", () => {
  const threeEvents = gameWithAllTypes();
  const [first, second] = threeEvents.events;

  const twoEvents = expectGame(undoLastEvent(threeEvents));
  expect(twoEvents).toStrictEqual({ ...newGame, events: [first, second] });

  const oneEvent = expectGame(undoLastEvent(twoEvents));
  expect(oneEvent).toStrictEqual({ ...newGame, events: [first] });

  const noEvents = expectGame(undoLastEvent(oneEvent));
  expect(noEvents).toStrictEqual(newGame);

  expect(undoLastEvent(noEvents)).toEqual(nothingToUndo);
});

test("is refused in a new game, which stays unchanged", () => {
  const game = expectGame(createGame(sampleNewGame()));

  expect(undoLastEvent(game)).toEqual(nothingToUndo);
  expect(game).toStrictEqual(newGame);
});

// "event-3" is the ID of the event that is undone.
test.each(["event-3", "event-4"])(
  "a new event with the ID '%s' is accepted after an undo",
  (id) => {
    const undone = expectGame(undoLastEvent(gameWithAllTypes()));
    const event = sampleLifeChange({ id, playerId: "p2", amount: 7 });

    expect(expectGame(addEvent(undone, event)).events).toEqual([
      ...undone.events,
      event,
    ]);
  },
);

test("undone poison counters can no longer be removed", () => {
  const game = addAll(
    newGame,
    samplePoisonChange({ amount: 2 }),
    samplePoisonChange({ amount: 3 }),
  );
  const undone = expectGame(undoLastEvent(game));

  expect(
    addEvent(undone, samplePoisonChange({ id: "next", amount: -3 })),
  ).toEqual({ ok: false, reason: "poison-below-zero" });
  expect(
    addEvent(undone, samplePoisonChange({ id: "next", amount: -2 })).ok,
  ).toBe(true);
});

test("removes the last event added, even when it has the earliest time", () => {
  const game = addAll(
    newGame,
    sampleLifeChange({ time: 3000 }),
    samplePoisonChange({ time: 2000 }),
    sampleCommanderDamage({ time: 1000 }),
  );

  expect(expectGame(undoLastEvent(game)).events).toEqual(
    game.events.slice(0, 2),
  );
});

test("gives the same result after JSON and back", () => {
  const game = gameWithAllTypes();
  const loaded = JSON.parse(JSON.stringify(game)) as Game;

  expect(undoLastEvent(loaded)).toStrictEqual(undoLastEvent(game));
});

describe.each([sampleElimination(), sampleConcession()])(
  "undo of a $type event",
  (event) => {
    const before = addAll(newGame, sampleLifeChange({ amount: -40 }));
    const after = expectGame(addEvent(before, { ...event, id: "out" }));
    const lifeChange = sampleLifeChange({ id: "next", amount: 1 });

    test("brings back the player and the suggestion", () => {
      expect(calculateEliminationSuggestions(after)).toEqual([]);

      const undone = expectGame(undoLastEvent(after));

      expect(undone).toStrictEqual(before);
      expect(calculateEliminationSuggestions(undone)).toEqual([
        { playerId: "p1", reasons: [{ type: "life" }] },
      ]);
    });

    test("lets the player change again", () => {
      expect(addEvent(after, lifeChange).ok).toBe(false);

      const undone = expectGame(undoLastEvent(after));

      expect(addEvent(undone, lifeChange).ok).toBe(true);
    });
  },
);

describe.each([
  { name: "win", event: sampleWin({ id: "end" }) },
  { name: "draw", event: sampleDraw({ id: "end" }) },
])("undo of a $name", ({ event }) => {
  const players = sampleNewGame().players.slice(0, 2);
  const before = addAll(
    expectGame(createGame(sampleNewGame({ players }))),
    sampleElimination({ playerId: "p2" }),
  );
  const after = expectGame(addEvent(before, event));
  const lifeChange = sampleLifeChange({ id: "next", amount: 1 });

  test("brings back the running game and the suggested winner", () => {
    expect(calculateSuggestedWinner(after)).toBeUndefined();

    const undone = expectGame(undoLastEvent(after));

    expect(undone).toStrictEqual(before);
    expect(calculateSuggestedWinner(undone)).toBe("p1");
    expect(calculateStandings(undone)).toBeUndefined();
  });

  test("lets the game go on", () => {
    expect(addEvent(after, lifeChange).ok).toBe(false);

    const undone = expectGame(undoLastEvent(after));

    expect(addEvent(undone, lifeChange).ok).toBe(true);
  });
});
