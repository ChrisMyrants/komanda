import { afterAll, beforeAll, describe, expect, test } from "vitest";
import type { Game } from "../../src/game/game";
import { MAX_NOTE_LENGTH } from "../../src/game/note";
import {
  oneEventOfEachType,
  sampleCommanderDamage,
  sampleDraw,
  sampleNewGame,
  sampleWin,
} from "../../src/game/testGame";
import {
  type Answer,
  answerWith,
  changeMaker,
  changeOf,
  database,
  deleteGame,
  deleteGroup,
  done,
  everythingStored,
  finishedGame,
  gamePath,
  getChanges,
  hashOf,
  headersOf,
  type Keys,
  makeGroup,
  markerOf,
  newKey,
  newKeys,
  overlapping,
  putGame,
  refused,
  send,
  sent,
  server,
  startServer,
} from "./api";

beforeAll(startServer);
afterAll(() => server.close());

/** A group with its maker, and two more phones that know the code. */
async function newGroup() {
  const maker = newKeys();
  await makeGroup(maker);
  return {
    maker,
    anna: { ...maker, phone: newKey() },
    marco: { ...maker, phone: newKey() },
  };
}

async function rowsOf(keys: Keys): Promise<Record<string, unknown>[]> {
  const { results } = await (
    await database()
  )
    .prepare(
      `SELECT games.* FROM games JOIN groups ON groups.id = group_id
       WHERE code_hash = ? ORDER BY change`,
    )
    .bind(await hashOf(keys.group))
    .all();
  return results;
}

interface Change {
  readonly id: string;
  readonly change: number;
  readonly deleted?: true;
}

interface Changes {
  readonly changes: readonly Change[];
  readonly last: number;
  readonly more: boolean;
}

function changesIn(answer: Answer): Changes {
  expect(answer.status).toBe(200);
  return answer.body as Changes;
}

/** Follows `last` until `more` is false, as a phone does. */
async function getAll(keys: Keys, after = 0): Promise<Changes[]> {
  const answer = changesIn(await getChanges(keys, after));
  return answer.more
    ? [answer, ...(await getAll(keys, answer.last))]
    : [answer];
}

describe("sending a game", () => {
  test("adds it for everyone in the group", async () => {
    const { anna, marco } = await newGroup();
    const game = sent("game-1", { note: "Zoë won 🎲" });

    expect(await putGame(anna, "game-1", game)).toEqual(done);

    expect(await getChanges(marco, 0)).toEqual(
      answerWith([changeOf("game-1", 1, game)], 1),
    );
  });

  test("keeps every type of event as it is", async () => {
    const { anna } = await newGroup();
    const game = sent("game-1", {
      game: finishedGame("game-1", { events: oneEventOfEachType }),
    });
    const draw = sent("game-2", {
      game: finishedGame("game-2", { events: [sampleDraw()] }),
    });
    await putGame(anna, "game-1", game);
    await putGame(anna, "game-2", draw);

    expect(await getChanges(anna, 0)).toEqual(
      answerWith([changeOf("game-1", 1, game), changeOf("game-2", 2, draw)], 2),
    );
  });

  test("again changes nothing and takes no number", async () => {
    const { anna } = await newGroup();
    await putGame(anna, "game-1");
    const before = await everythingStored();

    expect(await putGame(anna, "game-1")).toEqual(done);

    expect(await everythingStored()).toBe(before);
  });

  test("replaces an older revision, also its note", async () => {
    const { anna } = await newGroup();
    await putGame(anna, "game-1", sent("game-1", { note: "First" }));
    await putGame(anna, "game-2");
    const next = sent("game-1", {
      revision: 3,
      game: finishedGame("game-1", { startingLife: 30 }),
    });

    expect(await putGame(anna, "game-1", next)).toEqual(done);

    expect(await getChanges(anna, 0)).toEqual(
      answerWith(
        [changeOf("game-2", 2, sent("game-2")), changeOf("game-1", 3, next)],
        3,
      ),
    );
  });

  test.each([1, 2])(
    "with the old revision %i after 2 changes nothing",
    async (revision) => {
      const { anna } = await newGroup();
      await putGame(anna, "game-1", sent("game-1", { revision: 2 }));
      const before = await everythingStored();

      const late = sent("game-1", { revision, note: "Late" });
      expect(await putGame(anna, "game-1", late)).toEqual(done);

      expect(await everythingStored()).toBe(before);
    },
  );

  test("of another phone is refused, also for the maker", async () => {
    const { maker, anna, marco } = await newGroup();
    await putGame(anna, "game-1", sent("game-1", { revision: 2 }));
    const before = await everythingStored();

    for (const phone of [maker, marco]) {
      for (const revision of [1, 2, 3]) {
        expect(
          await putGame(phone, "game-1", sent("game-1", { revision })),
        ).toEqual(refused(403, "not-allowed"));
      }
    }

    expect(await everythingStored()).toBe(before);
  });

  test("stores an empty note as no note, and a broken emoji as it is", async () => {
    const { anna } = await newGroup();
    // The field for the note can cut an emoji into halves.
    const broken = sent("game-2", { note: "\ud83c" });
    await putGame(anna, "game-1", sent("game-1", { note: "" }));
    await putGame(anna, "game-2", broken);

    expect(await getChanges(anna, 0)).toEqual(
      answerWith(
        [changeOf("game-1", 1, sent("game-1")), changeOf("game-2", 2, broken)],
        2,
      ),
    );
  });

  test("stores only the fields of a game, at every level", async () => {
    const { anna } = await newGroup();
    const extra = { savedBy: "private" };
    const game = finishedGame("game-1", { events: oneEventOfEachType });
    const withExtra = {
      ...game,
      ...extra,
      players: game.players.map((player) => ({
        ...player,
        ...extra,
        commanders: player.commanders.map((commander) => ({
          ...commander,
          ...extra,
        })),
      })),
      events: [...game.events, sampleDraw()].map((event) => ({
        ...event,
        ...extra,
        // A known name in a place where it does not belong.
        name: "private",
      })),
    };
    const body = { ...sent("game-1", { game: withExtra }), ...extra };

    expect(await putGame(anna, "game-1", body)).toEqual(done);

    const [row] = await rowsOf(anna);
    expect(JSON.parse(String(row.game))).toEqual({
      ...game,
      events: [...game.events, sampleDraw()],
    });
    expect(await everythingStored()).not.toContain("private");
    expect(await everythingStored()).not.toContain("savedBy");
  });
});

describe("deleting a game", () => {
  test.each(["anna", "maker"] as const)(
    "works for %s and leaves only the ID and a number",
    async (name) => {
      const group = await newGroup();
      await putGame(group.anna, "game-1", sent("game-1", { note: "Note" }));

      expect(await deleteGame(group[name], "game-1")).toEqual(done);

      expect(await rowsOf(group.anna)).toEqual([
        {
          group_id: expect.any(Number),
          game_id: "game-1",
          change: 2,
          phone_hash: null,
          revision: null,
          version: null,
          game: null,
          note: null,
        },
      ]);
      expect(await getChanges(group.marco, 0)).toEqual(
        answerWith([markerOf("game-1", 2)], 2),
      );
    },
  );

  test("is refused for another phone", async () => {
    const { anna, marco } = await newGroup();
    await putGame(anna, "game-1");
    const before = await everythingStored();

    expect(await deleteGame(marco, "game-1")).toEqual(
      refused(403, "not-allowed"),
    );

    expect(await everythingStored()).toBe(before);
  });

  test("moves to a new maker, and away from the old one", async () => {
    const { maker, anna, marco } = await newGroup();
    await putGame(anna, "game-1");
    await changeMaker(marco);

    expect(await deleteGame(maker, "game-1")).toEqual(
      refused(403, "not-allowed"),
    );
    expect(await deleteGame(marco, "game-1")).toEqual(done);
  });

  test("again changes nothing and takes no number", async () => {
    const { maker, anna, marco } = await newGroup();
    await putGame(anna, "game-1");
    await deleteGame(anna, "game-1");
    const before = await everythingStored();

    for (const phone of [anna, maker, marco]) {
      expect(await deleteGame(phone, "game-1")).toEqual(done);
    }

    expect(await everythingStored()).toBe(before);
  });

  test("is final, also for a game that the server never had", async () => {
    const { maker, anna } = await newGroup();
    await putGame(anna, "game-1");
    await deleteGame(anna, "game-1");
    expect(await deleteGame(anna, "on its way")).toEqual(done);
    const before = await everythingStored();

    for (const id of ["game-1", "on its way"]) {
      for (const phone of [anna, maker]) {
        expect(await putGame(phone, id, sent(id, { revision: 9 }))).toEqual(
          refused(410, "game-deleted"),
        );
      }
    }

    expect(await everythingStored()).toBe(before);
    expect(await getChanges(anna, 0)).toEqual(
      answerWith([markerOf("game-1", 2), markerOf("on its way", 3)], 3),
    );
  });
});

describe("getting changes", () => {
  test("gives nothing when nothing changed", async () => {
    const { anna } = await newGroup();

    expect(await getChanges(anna, 0)).toEqual(answerWith([], 0));
    await putGame(anna, "game-1");
    expect(await getChanges(anna, 1)).toEqual(answerWith([], 1));
  });

  test("gives at most 20, and then the rest", async () => {
    const { anna } = await newGroup();
    const ids = Array.from({ length: 41 }, (_, index) => `game-${index + 1}`);
    for (const id of ids) await putGame(anna, id);

    const answers = await getAll(anna);

    expect(answers.map(({ changes }) => changes.length)).toEqual([20, 20, 1]);
    expect(answers.map(({ last }) => last)).toEqual([20, 40, 41]);
    expect(
      answers.flatMap(({ changes }) => changes.map(({ id }) => id)),
    ).toEqual(ids);
    // Exactly full is not "more".
    expect(await getChanges(anna, 21)).toMatchObject({
      body: { last: 41, more: false },
    });
  });

  /** The size of the whole answer, in bytes. */
  async function bytesOf(keys: Keys, after: number): Promise<number> {
    const response = await server.fetch(`/games?after=${after}`, {
      headers: headersOf(keys),
    });
    return (await response.arrayBuffer()).byteLength;
  }

  /** A game with names of about this many characters. */
  function gameWithText(id: string, text: string): Game {
    const [player, ...others] = sampleNewGame().players;
    return finishedGame(id, {
      players: [{ ...player, name: text }, ...others],
    });
  }

  test.each([
    ["a", 1],
    ["ë", 2],
    ["🎲", 4],
  ])("gives at most 3 MB, where %s has %i bytes", async (letter, bytes) => {
    const { anna } = await newGroup();
    for (const id of ["1", "2", "3", "4"]) {
      const game = gameWithText(id, letter.repeat(990_000 / bytes));
      expect(await putGame(anna, id, sent(id, { game }))).toEqual(done);
    }

    const answers = await getAll(anna);

    // Three of these fit, and four do not. Counted as characters, more "ë" would fit.
    expect(answers.map(({ changes }) => changes.length)).toEqual([3, 1]);
    const size = await bytesOf(anna, 0);
    expect(size).toBeGreaterThan(2_900_000);
    expect(size).toBeLessThanOrEqual(3_000_000);
  });

  test("never gives more than 3 MB, also with the longest IDs and notes", async () => {
    const { anna } = await newGroup();
    // Each of these characters needs 6 bytes in JSON.
    const idOf = (index: number) => String(index).padStart(100, "\u0001");
    const note = "\u0001".repeat(MAX_NOTE_LENGTH);
    // Together 20 games and notes are just below 3 MB, and the IDs around them are too much.
    const empty = JSON.stringify(gameWithText(idOf(1), ""));
    const text = "a".repeat(
      149_900 - empty.length - JSON.stringify(note).length,
    );
    for (let index = 1; index <= 20; index++) {
      const id = idOf(index);
      const game = gameWithText(id, text);
      expect(await putGame(anna, id, sent(id, { game, note }))).toEqual(done);
    }

    const size = await bytesOf(anna, 0);

    expect(size).toBeGreaterThan(2_800_000);
    expect(size).toBeLessThanOrEqual(3_000_000);
  });

  test("gives two of the largest games one at a time if they do not fit", async () => {
    const { anna } = await newGroup();
    for (const id of ["1", "2"]) {
      const game = gameWithText(id, "a".repeat(1_498_500));
      expect(await putGame(anna, id, sent(id, { game }))).toEqual(done);
    }

    const answers = await getAll(anna);

    expect(answers.map(({ changes }) => changes.length)).toEqual([1, 1]);
  });

  test("gives a number that the group does not have yet no changes", async () => {
    const { anna } = await newGroup();
    await putGame(anna, "game-1");

    expect(await getChanges(anna, 50)).toEqual(answerWith([], 1));
  });
});

test("the longest game comes back the same", async () => {
  const { anna } = await newGroup();
  // IDs of 32 characters, as the app makes them, and the largest type of event.
  const idOf = (index: number) => String(index).padStart(32, "0");
  const players = sampleNewGame().players.map((player, index) => ({
    ...player,
    id: idOf(index),
    commanders: [{ id: idOf(10 + index), name: "Zoë 🎲" }],
  }));
  const events = Array.from({ length: 4999 }, (_, index) =>
    sampleCommanderDamage({
      id: idOf(100 + index),
      commanderId: idOf(11),
      playerId: idOf(0),
    }),
  );
  const game = sent("long", {
    game: finishedGame("long", {
      players,
      firstPlayerId: idOf(0),
      events: [...events, sampleWin({ id: idOf(9999), winnerId: idOf(0) })],
    }),
    note: "n".repeat(MAX_NOTE_LENGTH),
  });

  expect(await putGame(anna, "long", game)).toEqual(done);

  expect(await getChanges(anna, 0)).toEqual(
    answerWith([changeOf("long", 1, game)], 1),
  );
});

describe("a group that does not exist", () => {
  async function expectRefusals(keys: Keys, refusal: Answer) {
    const before = await everythingStored();
    expect(await putGame(keys, "game-1")).toEqual(refusal);
    expect(await putGame(keys, "game-2")).toEqual(refusal);
    expect(await deleteGame(keys, "game-1")).toEqual(refusal);
    expect(await deleteGame(keys, "game-2")).toEqual(refusal);
    expect(await getChanges(keys, 0)).toEqual(refusal);
    expect(await everythingStored()).toBe(before);
  }

  test("is unknown", async () => {
    await expectRefusals(newKeys(), refused(401, "unknown-group"));
  });

  test("or was deleted, with its games and markers", async () => {
    const { maker, anna } = await newGroup();
    await putGame(anna, "game-1");
    await putGame(anna, "game-2");
    await deleteGame(anna, "game-2");

    expect(await deleteGroup(anna)).toEqual(refused(403, "not-allowed"));
    expect(await rowsOf(maker)).toHaveLength(2);
    expect(await deleteGroup(maker)).toEqual(done);

    expect(await rowsOf(maker)).toEqual([]);
    await expectRefusals(anna, refused(410, "group-deleted"));
    await expectRefusals(maker, refused(410, "group-deleted"));
  });
});

test("one group never changes or shows the games of another", async () => {
  const { maker: other } = await newGroup();
  const note = "Only for the other group";
  await putGame(other, "game-1", sent("game-1", { note }));
  await putGame(other, "game-2");
  const before = await rowsOf(other);

  // The same phone and the same IDs, in a group of its own.
  const mine = { ...newKeys(), phone: other.phone };
  await makeGroup(mine);
  expect(await deleteGame(mine, "game-2")).toEqual(done);
  expect(
    await putGame(mine, "game-1", sent("game-1", { revision: 5 })),
  ).toEqual(done);
  expect(await getChanges(mine, 0)).toEqual(
    answerWith(
      [
        markerOf("game-2", 1),
        changeOf("game-1", 2, sent("game-1", { revision: 5 })),
      ],
      2,
    ),
  );
  expect(await deleteGame(mine, "game-1")).toEqual(done);
  expect(await deleteGroup(mine)).toEqual(done);

  expect(await rowsOf(other)).toEqual(before);
});

describe("at the same moment", () => {
  const { putGame, deleteGame, deleteGroup, getChanges } = overlapping;
  // Several rounds, because the order of the requests is a matter of luck.
  const rounds = Array.from({ length: 10 }, (_, index) => index + 1);
  const numbers = Array.from({ length: 8 }, (_, index) => index + 1);

  test.each(rounds)("every change gets its own number (%i)", async () => {
    const { maker } = await newGroup();

    const answers = await Promise.all(
      numbers.map((number) =>
        number % 4 === 0
          ? deleteGame(maker, `game-${number}`)
          : putGame({ ...maker, phone: newKey() }, `game-${number}`),
      ),
    );

    expect(answers).toEqual(answers.map(() => done));
    const rows = await rowsOf(maker);
    expect(rows.map(({ change }) => change)).toEqual(numbers);
  });

  test.each(rounds)("the newest revision stays (%i)", async () => {
    const { anna } = await newGroup();
    const revisions = [3, 8, 1, 6, 2, 7, 5, 4];

    const answers = await Promise.all(
      revisions.map((revision) =>
        putGame(
          anna,
          "game-1",
          sent("game-1", { revision, note: `${revision}` }),
        ),
      ),
    );

    expect(answers).toEqual(answers.map(() => done));
    expect(await rowsOf(anna)).toMatchObject([{ revision: 8, note: '"8"' }]);
  });

  test.each(rounds)("one of several phones gets the ID (%i)", async () => {
    const { maker } = await newGroup();
    const phones = numbers.map(() => ({ ...maker, phone: newKey() }));

    const answers = await Promise.all(
      phones.map((phone) => putGame(phone, "game-1")),
    );

    const winner = answers.findIndex(({ status }) => status === 200);
    expect(answers).toEqual(
      answers.map((_, index) =>
        index === winner ? done : refused(403, "not-allowed"),
      ),
    );
    expect(await rowsOf(maker)).toMatchObject([
      { change: 1, phone_hash: await hashOf(phones[winner].phone) },
    ]);
  });

  test.each(rounds)("a deletion wins over a game (%i)", async () => {
    const { anna } = await newGroup();

    const [put, deletion] = await Promise.all([
      putGame(anna, "game-1"),
      deleteGame(anna, "game-1"),
      putGame(anna, "game-1", sent("game-1", { revision: 2 })),
    ]);

    expect([200, 410]).toContain(put.status);
    expect(deletion).toEqual(done);
    expect(await rowsOf(anna)).toMatchObject([{ game: null }]);
  });

  test.each(rounds)("no game stays in a deleted group (%i)", async () => {
    const { maker, anna } = await newGroup();

    const [first, , deletion] = await Promise.all([
      putGame(anna, "game-1"),
      deleteGame(anna, "game-2"),
      deleteGroup(maker),
      putGame(anna, "game-3"),
      deleteGame(anna, "game-4"),
    ]);

    expect([200, 410]).toContain(first.status);
    expect(deletion).toEqual(done);
    expect(await rowsOf(maker)).toEqual([]);
  });

  test("a phone that follows the changes misses nothing", async () => {
    const { anna } = await newGroup();
    const ids = Array.from({ length: 50 }, (_, index) => `game-${index}`);
    for (const id of ids) await putGame(anna, id);

    async function change() {
      for (const [index, id] of ids.entries()) {
        if (index % 3 === 0) await deleteGame(anna, id);
        if (index % 3 === 1) {
          await putGame(anna, id, sent(id, { revision: 2 }));
        }
        await putGame(anna, `new-${id}`);
      }
    }
    async function follow() {
      const known = new Map<string, Change>();
      let after = 0;
      for (let more = true; more;) {
        const answer = changesIn(await getChanges(anna, after));
        for (const change of answer.changes) known.set(change.id, change);
        ({ last: after, more } = answer);
      }
      return { known, after };
    }
    const [{ known, after }] = await Promise.all([follow(), change()]);
    for (const { changes } of await getAll(anna, after)) {
      for (const change of changes) known.set(change.id, change);
    }

    const all = (await getAll(anna)).flatMap(({ changes }) => changes);
    expect(all).toHaveLength(100);
    expect([...known.values()].sort((a, b) => a.change - b.change)).toEqual(
      all,
    );
  });
});

test("the database itself refuses half a game and a number that is used", async () => {
  const { maker } = await newGroup();
  await putGame(maker, "game-1");
  const [{ group_id }] = await rowsOf(maker);
  const insert = (await database()).prepare(
    `INSERT INTO games (group_id, game_id, change, phone_hash, revision, version, game, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
  );

  for (const half of [
    [null, 1, 1, "{}", null],
    ["a", null, 1, "{}", null],
    ["a", 1, null, "{}", null],
    ["a", 1, 1, null, null],
    [null, null, null, null, '"Note"'],
  ]) {
    await expect(
      insert.bind(group_id, "game-2", 2, ...half).run(),
    ).rejects.toThrow("CHECK");
  }
  const complete = ["a", 1, 1, "{}", null];
  await expect(
    insert.bind(group_id, "game-2", 1, ...complete).run(),
  ).rejects.toThrow("UNIQUE");
  await expect(
    insert.bind(group_id, "game-1", 2, ...complete).run(),
  ).rejects.toThrow("UNIQUE");
});

test("no key is stored, and no key, name or note is in an error or a log", async () => {
  server.clearLogs();
  const { maker, anna, marco } = await newGroup();
  const secret = "Zoë-secret";
  const [player, ...others] = sampleNewGame().players;
  const game = finishedGame(secret, {
    players: [{ ...player, name: secret }, ...others],
  });
  const good = sent(secret, { game, note: secret });
  const headers = headersOf(anna);
  const answers = [
    await putGame(anna, secret, good),
    await putGame(marco, secret, good),
    await putGame(anna, secret, { ...good, version: 2 }),
    await putGame(anna, secret, { ...good, note: secret.repeat(100) }),
    await send("PUT", gamePath(secret), headers, `{"note":"${secret}"`),
    await send("PUT", gamePath(secret), headers, secret.repeat(200_000)),
    await send("GET", `/games?after=${encodeURIComponent(secret)}`, headers),
    await deleteGame(marco, secret),
  ];
  const stored = await everythingStored();
  // Shows that the search looks in the right place.
  expect(stored).toContain(await hashOf(anna.phone));
  expect(stored).toContain(secret);
  answers.push(
    await deleteGame(anna, secret),
    await putGame(anna, secret, good),
    await deleteGroup(maker),
    await putGame(anna, secret, good),
  );

  expect(answers.map(({ status }) => status)).toEqual([
    200, 403, 400, 400, 400, 413, 400, 403, 200, 410, 200, 410,
  ]);
  const said = JSON.stringify(answers) + JSON.stringify(server.getLogs());
  const everything = said + stored + (await everythingStored());
  expect(said).not.toContain(secret);
  expect(said).not.toContain(encodeURIComponent(secret));
  expect(await everythingStored()).not.toContain(secret);
  for (const key of [maker.group, maker.phone, anna.phone, marco.phone]) {
    expect(everything).not.toContain(key);
  }
});
