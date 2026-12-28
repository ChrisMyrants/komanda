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

/** A game with six players, where only the one with this number is changed. */
function createWithPlayer(number: number, changes: Partial<Player>) {
  const players = samplePlayers(6);
  players[number - 1] = { ...samplePlayer(number), ...changes };
  return create({ players });
}

function createWithPlayer1(changes: Partial<Player>) {
  return createWithPlayer(1, changes);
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

const positions = ["first", "second"] as const;

/** Two commanders: the given one in this position, and a valid one beside it. */
function twoCommanders(
  position: (typeof positions)[number],
  commander: Commander,
): Commander[] {
  const valid = { id: "valid", name: "Valid" };
  return position === "first" ? [commander, valid] : [valid, commander];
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

  test.each([0, -1, 20.5, NaN, Infinity, 2 ** 53])(
    "refuses %d",
    (startingLife) => {
      expect(create({ startingLife })).toEqual(
        refused("invalid-starting-life"),
      );
    },
  );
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

  test("of commanders are stored in one Unicode form", () => {
    const game = expectGame(
      createWithPlayer1({
        commanders: [
          { id: "c1", name: "Jose\u0301" },
          { id: "c2", name: "Jose\u0301" },
        ],
      }),
    );
    expect(game.players[0].commanders.map(({ name }) => name)).toEqual([
      "Jos\u00e9",
      "Jos\u00e9",
    ]);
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
});

// The rules hold for everyone, so bad data must be found in any position:
// the first, a middle and the last player, and the first and second commander.
describe.each([1, 4, 6])("player %i of 6", (number) => {
  test.each([0, 3])("cannot have %i commanders", (count) => {
    expect(createWithPlayer(number, { commanders: commanders(count) })).toEqual(
      refused("wrong-commander-count"),
    );
  });

  test("cannot have an empty ID", () => {
    expect(createWithPlayer(number, { id: "" })).toEqual(refused("empty-id"));
  });

  test("cannot have an empty name", () => {
    expect(createWithPlayer(number, { name: " " })).toEqual(
      refused("empty-player-name"),
    );
  });

  test("cannot have two commanders with the same ID", () => {
    const same = { id: "same", name: "Commander" };
    expect(createWithPlayer(number, { commanders: [same, same] })).toEqual(
      refused("duplicate-id"),
    );
  });

  describe.each(positions)("%s commander", (position) => {
    test.each([
      { problem: "an empty ID", id: "", reason: "empty-id" },
      { problem: "its player's ID", id: `p${number}`, reason: "duplicate-id" },
    ] as const)("cannot have $problem", ({ id, reason }) => {
      const commanders = twoCommanders(position, { id, name: "Bad" });
      expect(createWithPlayer(number, { commanders })).toEqual(refused(reason));
    });

    test("cannot have an empty name", () => {
      const commanders = twoCommanders(position, { id: "bad", name: " " });
      expect(createWithPlayer(number, { commanders })).toEqual(
        refused("empty-commander-name"),
      );
    });
  });

  test("gets clean names, also for both commanders", () => {
    const game = expectGame(
      createWithPlayer(number, {
        name: " Anna  Maria ",
        commanders: [
          { id: "c1", name: " The  First " },
          { id: "c2", name: " The  Second " },
        ],
      }),
    );
    const player = game.players[number - 1];
    expect(player.name).toBe("Anna Maria");
    expect(player.commanders.map(({ name }) => name)).toEqual([
      "The First",
      "The Second",
    ]);
  });

  test("can go first", () => {
    const firstPlayerId = `p${number}`;
    const game = expectGame(create({ firstPlayerId }));
    expect(game.firstPlayerId).toBe(firstPlayerId);
  });
});

// The smallest game, where player 2 is also the last one. One example of every
// reason is enough here: the tests above look at each rule more closely.
describe("in a game with two players", () => {
  const player1 = samplePlayer(1);
  const player2 = samplePlayer(2);

  /** The changes that make player 2 different from the valid sample. */
  function withPlayer2(changes: Partial<Player>): Partial<NewGame> {
    return { players: [player1, { ...player2, ...changes }] };
  }

  test("the sample data is accepted", () => {
    expect(create(withPlayer2({})).ok).toBe(true);
  });

  test.each<{ reason: RefusalReason; changes: Partial<NewGame> }>([
    { reason: "wrong-player-count", changes: { players: [player1] } },
    {
      reason: "wrong-commander-count",
      changes: withPlayer2({ commanders: [] }),
    },
    { reason: "empty-id", changes: withPlayer2({ id: "" }) },
    { reason: "duplicate-id", changes: withPlayer2({ id: "p1" }) },
    { reason: "empty-player-name", changes: withPlayer2({ name: "" }) },
    {
      reason: "duplicate-player-name",
      changes: withPlayer2({ name: "Player 1" }),
    },
    {
      reason: "empty-commander-name",
      changes: withPlayer2({ commanders: [{ id: "c", name: "" }] }),
    },
    {
      reason: "unknown-player",
      changes: { ...withPlayer2({}), firstPlayerId: "p3" },
    },
    {
      reason: "invalid-starting-life",
      changes: { ...withPlayer2({}), startingLife: 0 },
    },
    { reason: "invalid-time", changes: { ...withPlayer2({}), startedAt: 0 } },
  ])("refuses with the reason $reason", ({ reason, changes }) => {
    expect(create(changes)).toEqual(refused(reason));
  });
});

// Neighbours, the two ends of the table, and a pair without the first player.
// Each pair is tested both ways, so the other player comes earlier or later.
describe.each([
  [1, 2],
  [2, 1],
  [1, 6],
  [6, 1],
  [4, 6],
  [6, 4],
])("player %i, compared with player %i,", (number, other) => {
  test("cannot have the same name", () => {
    expect(createWithPlayer(number, { name: `Player ${other}` })).toEqual(
      refused("duplicate-player-name"),
    );
  });

  test("cannot have the same ID", () => {
    expect(createWithPlayer(number, { id: `p${other}` })).toEqual(
      refused("duplicate-id"),
    );
  });

  describe.each(positions)("%s commander", (position) => {
    test.each([
      { owner: "the other player", id: `p${other}` },
      { owner: "the other player's commander", id: `p${other}-c1` },
    ])("cannot have the ID of $owner", ({ id }) => {
      const commanders = twoCommanders(position, { id, name: "Same ID" });
      expect(createWithPlayer(number, { commanders })).toEqual(
        refused("duplicate-id"),
      );
    });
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
