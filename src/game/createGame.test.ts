import { describe, expect, test } from "vitest";
import { createGame } from "./createGame";
import type { NewGame } from "./createGame";
import type { Commander, Player } from "./game";
import type { RefusalReason } from "./gameResult";
import {
  expectGame,
  sampleNewGame,
  samplePlayer,
  samplePlayers,
} from "./testGame";

function create(changes: Partial<NewGame> = {}) {
  return createGame(sampleNewGame(changes));
}

/** A game where player 1 is changed and player 2 is valid. */
function createWithPlayer1(changes: Partial<Player>) {
  return create({
    players: [{ ...samplePlayer(1), ...changes }, samplePlayer(2)],
  });
}

function refused(reason: RefusalReason) {
  return { ok: false, reason };
}

function commanders(count: number): Commander[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `c${index}`,
    name: `Commander ${index}`,
  }));
}

test("creates a game with everything it was given and no events", () => {
  const anna = {
    id: "a",
    name: "Anna",
    commanders: [
      { id: "a1", name: "First" },
      { id: "a2", name: "Second" },
    ],
  };
  const marco = {
    id: "m",
    name: "Marco",
    commanders: [{ id: "m1", name: "Third" }],
  };

  const result = createGame({
    id: "g",
    startedAt: 1_800_000_000_000,
    players: [anna, marco],
    firstPlayerId: "m",
    startingLife: 30,
  });

  expect(result).toEqual({
    ok: true,
    game: {
      id: "g",
      startedAt: 1_800_000_000_000,
      startingLife: 30,
      players: [anna, marco],
      firstPlayerId: "m",
      events: [],
    },
  });
});

describe("number of players and commanders", () => {
  test.each([2, 6])("accepts %i players", (count) => {
    const game = expectGame(create({ players: samplePlayers(count) }));
    expect(game.players).toHaveLength(count);
  });

  test.each([0, 1, 7])("refuses %i players", (count) => {
    expect(create({ players: samplePlayers(count) })).toEqual(
      refused("wrong-player-count"),
    );
  });

  test.each([1, 2])("accepts %i commanders", (count) => {
    const game = expectGame(
      createWithPlayer1({ commanders: commanders(count) }),
    );
    expect(game.players[0].commanders).toHaveLength(count);
  });

  test.each([0, 3])("refuses %i commanders", (count) => {
    expect(createWithPlayer1({ commanders: commanders(count) })).toEqual(
      refused("wrong-commander-count"),
    );
  });
});

describe("starting life", () => {
  test("is 40 when left out", () => {
    expect(expectGame(create()).startingLife).toBe(40);
  });

  test("can be as low as 1", () => {
    expect(expectGame(create({ startingLife: 1 })).startingLife).toBe(1);
  });

  test.each([0, -1, 20.5, NaN, Infinity])("refuses %d", (startingLife) => {
    expect(create({ startingLife })).toEqual(refused("invalid-starting-life"));
  });
});

describe("first player", () => {
  // The ID of a commander is in the game, but it is not a player.
  test.each(["nobody", "", "p1-c1"])("refuses the ID '%s'", (firstPlayerId) => {
    expect(create({ firstPlayerId })).toEqual(refused("unknown-player"));
  });
});

describe("names", () => {
  test("are cleaned", () => {
    const game = expectGame(
      createWithPlayer1({
        name: "  Anna   Maria ",
        commanders: [{ id: "c", name: " Some   Commander " }],
      }),
    );
    expect(game.players[0].name).toBe("Anna Maria");
    expect(game.players[0].commanders[0].name).toBe("Some Commander");
  });

  test.each(["", "   "])("refuses the player name '%s'", (name) => {
    expect(createWithPlayer1({ name })).toEqual(refused("empty-player-name"));
  });

  test.each(["", "   "])("refuses the commander name '%s'", (name) => {
    expect(createWithPlayer1({ commanders: [{ id: "c", name }] })).toEqual(
      refused("empty-commander-name"),
    );
  });

  test.each(["Player 2", "pLAYER 2", "  Player   2 "])(
    "refuses '%s' next to 'Player 2'",
    (name) => {
      expect(createWithPlayer1({ name })).toEqual(
        refused("duplicate-player-name"),
      );
    },
  );

  test.each([
    { form: "the other Unicode form", name: "Jose\u0301" },
    { form: "the other Unicode form in capitals", name: "JOSE\u0301" },
  ])("refuses $form of another player's name", ({ name }) => {
    const players = [
      { ...samplePlayer(1), name: "Jos\u00e9" },
      { ...samplePlayer(2), name },
    ];
    expect(create({ players })).toEqual(refused("duplicate-player-name"));
  });

  test("of commanders may repeat, for one player and between players", () => {
    const sameName = [
      { id: "c1", name: "Commander 2" },
      { id: "c2", name: "Commander 2" },
    ];
    expect(createWithPlayer1({ commanders: sameName }).ok).toBe(true);
  });
});

describe("IDs", () => {
  test.each(["", "  "])("refuses '%s' as any ID", (id) => {
    const emptyCommanderId = [{ id, name: "Commander" }];

    expect(create({ id })).toEqual(refused("empty-id"));
    expect(createWithPlayer1({ id })).toEqual(refused("empty-id"));
    expect(createWithPlayer1({ commanders: emptyCommanderId })).toEqual(
      refused("empty-id"),
    );
  });

  test("refuses two players with the same ID", () => {
    expect(createWithPlayer1({ id: "p2" })).toEqual(refused("duplicate-id"));
  });

  test.each([
    ["the other commander of the same player", ["c", "c"]],
    ["the commander of another player", ["p2-c1"]],
    ["a player", ["p2"]],
  ])("refuses a commander with the ID of %s", (_, ids) => {
    const commanders = ids.map((id) => ({ id, name: "Commander" }));
    expect(createWithPlayer1({ commanders })).toEqual(refused("duplicate-id"));
  });
});

describe("start time", () => {
  test.each([1, 8_640_000_000_000_000])("accepts %d", (startedAt) => {
    expect(expectGame(create({ startedAt })).startedAt).toBe(startedAt);
  });

  test.each([0, -1, 1.5, NaN, Infinity, 8_640_000_000_000_001])(
    "refuses %d",
    (startedAt) => {
      expect(create({ startedAt })).toEqual(refused("invalid-time"));
    },
  );
});

test("changing the original data later does not change the game", () => {
  const commander = { id: "c", name: "Commander" };
  const player = { id: "p", name: "Anna", commanders: [commander] };
  const players = [player, samplePlayer(2)];
  const game = expectGame(create({ players, firstPlayerId: "p" }));

  commander.name = "Changed";
  player.name = "Changed";
  player.commanders.pop();
  players.pop();

  expect(game.players).toEqual([
    { id: "p", name: "Anna", commanders: [{ id: "c", name: "Commander" }] },
    samplePlayer(2),
  ]);
});
