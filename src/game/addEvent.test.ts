import { describe, expect, test } from "vitest";
import { addEvent } from "./addEvent";
import { createGame } from "./createGame";
import type { LifeChangeEvent } from "./game";
import type { RefusalReason } from "./gameResult";
import {
  expectGame,
  sampleCommanderDamage,
  sampleLifeChange,
  sampleNewGame,
} from "./testGame";

const newGame = expectGame(createGame(sampleNewGame()));

/** Adds a life change to a new game. */
function add(changes: Partial<LifeChangeEvent> = {}) {
  return addEvent(newGame, sampleLifeChange(changes));
}

function refused(reason: RefusalReason) {
  return { ok: false, reason };
}

test("adds events at the end, in the order they arrive", () => {
  const first = sampleLifeChange({ id: "event-1", amount: -3 });
  const second = sampleLifeChange({ id: "event-2", amount: 5 });

  const game = expectGame(
    addEvent(expectGame(addEvent(newGame, first)), second),
  );

  expect(game).toEqual({ ...newGame, events: [first, second] });
});

test("leaves the old game unchanged", () => {
  const before = expectGame(add());
  const expected = copyOf(before);

  const after = expectGame(
    addEvent(before, sampleLifeChange({ id: "event-2" })),
  );

  expect(after).not.toBe(before);
  expect(before).toEqual(expected);
});

test("a refused event leaves the game unchanged", () => {
  const before = expectGame(add());
  const expected = copyOf(before);

  expect(addEvent(before, sampleLifeChange()).ok).toBe(false);
  expect(before).toEqual(expected);
});

test("changing the original event later does not change the game", () => {
  const event = {
    type: "life-change" as const,
    id: "event-1",
    time: 1_800_000_060_000,
    playerId: "p1",
    amount: -3,
  };
  const game = expectGame(addEvent(newGame, event));

  event.amount = -10;

  expect(game.events[0].amount).toBe(-3);
});

test("a game stays the same after being turned into JSON and back", () => {
  const game = expectGame(add());
  expect(JSON.parse(JSON.stringify(game))).toStrictEqual(game);
});

describe("event ID", () => {
  test.each(["", "  "])("refuses '%s'", (id) => {
    expect(add({ id })).toEqual(refused("empty-id"));
  });

  test("refuses an ID that another event has", () => {
    const game = expectGame(add({ id: "same" }));
    expect(
      addEvent(game, sampleLifeChange({ id: "same", playerId: "p2" })),
    ).toEqual(refused("duplicate-id"));
  });
});

describe("event ID in a game with three events", () => {
  const ids = ["event-1", "event-2", "event-3"];
  const game = ids.reduce(
    (game, id) => expectGame(addEvent(game, sampleLifeChange({ id }))),
    newGame,
  );

  test.each(ids)("refuses '%s' again", (id) => {
    expect(addEvent(game, sampleLifeChange({ id }))).toEqual(
      refused("duplicate-id"),
    );
  });
});

describe("event time", () => {
  test.each([0, -1, 1.5, NaN, Infinity, 8_640_000_000_000_001])(
    "refuses %d",
    (time) => {
      expect(add({ time })).toEqual(refused("invalid-time"));
    },
  );

  test("may be earlier than the start of the game and other events", () => {
    const game = expectGame(add({ time: newGame.startedAt - 1000 }));
    const earlier = sampleLifeChange({
      id: "event-2",
      time: newGame.startedAt - 2000,
    });
    expect(addEvent(game, earlier).ok).toBe(true);
  });
});

describe("life change", () => {
  test.each(["p1", "p4", "p6"])("accepts player '%s' of six", (playerId) => {
    expect(expectGame(add({ playerId })).events[0].playerId).toBe(playerId);
  });

  // The ID of a commander is in the game, but it is not a player.
  test.each(["nobody", "", "p1-c1"])("refuses player '%s'", (playerId) => {
    expect(add({ playerId })).toEqual(refused("unknown-player"));
  });

  test.each([1, -1])("accepts the amount %i", (amount) => {
    expect(expectGame(add({ amount })).events[0].amount).toBe(amount);
  });

  test.each([0, -0, 0.5, -1.5, NaN, Infinity, -Infinity, 2 ** 53])(
    "refuses the amount %d",
    (amount) => {
      expect(add({ amount })).toEqual(refused("invalid-amount"));
    },
  );
});

describe("commander damage", () => {
  test("is added as one event", () => {
    const event = sampleCommanderDamage({ amount: 1 });
    expect(expectGame(addEvent(newGame, event)).events).toEqual([event]);
  });

  test.each([0, -1, 1.5, NaN, 2 ** 53])("refuses the amount %d", (amount) => {
    expect(addEvent(newGame, sampleCommanderDamage({ amount }))).toEqual(
      refused("invalid-amount"),
    );
  });

  // "p1-c1" is a commander, so it is not a player.
  test.each(["nobody", "p1-c1"])("refuses player '%s'", (playerId) => {
    expect(addEvent(newGame, sampleCommanderDamage({ playerId }))).toEqual(
      refused("unknown-player"),
    );
  });

  // "p2" is a player, so it is not a commander.
  test.each(["nobody", "p2"])("refuses commander '%s'", (commanderId) => {
    expect(addEvent(newGame, sampleCommanderDamage({ commanderId }))).toEqual(
      refused("unknown-commander"),
    );
  });
});

/** A separate copy to compare with, in case the original is changed. */
function copyOf<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}
