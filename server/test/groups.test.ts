import { afterAll, beforeAll, describe, expect, test } from "vitest";
import {
  changeMaker,
  database,
  deleteGroup,
  done,
  type Keys,
  makeGroup,
  newKey,
  newKeys,
  overlapping,
  refused,
  server,
  startServer,
} from "./api";

beforeAll(startServer);
afterAll(() => server.close());

/** SHA-256 as hexadecimal text, written apart from the server to check its work. */
async function hashOf(key: string): Promise<string> {
  const bytes = new TextEncoder().encode(key);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

async function rowsOf(keys: Keys): Promise<Record<string, unknown>[]> {
  const { results } = await (
    await database()
  )
    .prepare("SELECT * FROM groups WHERE code_hash = ?")
    .bind(await hashOf(keys.group))
    .all();
  return results;
}

/** The row of a group that exists and belongs to these keys. */
async function completeRow(keys: Keys) {
  return {
    id: expect.any(Number),
    code_hash: await hashOf(keys.group),
    maker_hash: await hashOf(keys.phone),
    recovery_hash: await hashOf(keys.recovery),
    made_at: expect.any(Number),
  };
}

async function deletedRow(keys: Keys) {
  return {
    id: expect.any(Number),
    code_hash: await hashOf(keys.group),
    maker_hash: null,
    recovery_hash: null,
    made_at: null,
  };
}

describe("making a group", () => {
  test("stores one row with only hashes", async () => {
    const keys = newKeys();
    const before = Date.now();

    expect(await makeGroup(keys)).toEqual(done);

    const rows = await rowsOf(keys);
    expect(rows).toEqual([await completeRow(keys)]);
    expect(rows[0].made_at).toBeGreaterThanOrEqual(before);
    expect(rows[0].made_at).toBeLessThanOrEqual(Date.now());
  });

  test("gives the same answer again and changes nothing", async () => {
    const keys = newKeys();
    await makeGroup(keys);
    const before = await rowsOf(keys);

    expect(await makeGroup(keys)).toEqual(done);

    expect(await rowsOf(keys)).toEqual(before);
  });

  test.each(["phone", "recovery"] as const)(
    "refuses a used code with another %s key",
    async (name) => {
      const keys = newKeys();
      await makeGroup(keys);
      const before = await rowsOf(keys);

      expect(await makeGroup({ ...keys, [name]: newKey() })).toEqual(
        refused(409, "code-in-use"),
      );

      expect(await rowsOf(keys)).toEqual(before);
    },
  );
});

describe("deleting a group", () => {
  test("leaves only the hash of the group code", async () => {
    const keys = newKeys();
    await makeGroup(keys);

    expect(await deleteGroup(keys)).toEqual(done);

    expect(await rowsOf(keys)).toEqual([await deletedRow(keys)]);
  });

  test("is refused for another phone", async () => {
    const keys = newKeys();
    await makeGroup(keys);

    expect(await deleteGroup({ ...keys, phone: newKey() })).toEqual(
      refused(403, "not-allowed"),
    );

    expect(await rowsOf(keys)).toEqual([await completeRow(keys)]);
  });

  test("answers every later request with group-deleted", async () => {
    const keys = newKeys();
    await makeGroup(keys);
    await deleteGroup(keys);
    const gone = refused(410, "group-deleted");

    expect(await makeGroup(keys)).toEqual(gone);
    expect(await makeGroup({ ...newKeys(), group: keys.group })).toEqual(gone);
    expect(await deleteGroup(keys)).toEqual(gone);
    expect(await deleteGroup({ ...keys, phone: newKey() })).toEqual(gone);
    expect(await changeMaker(keys)).toEqual(gone);
    expect(await changeMaker({ ...keys, recovery: newKey() })).toEqual(gone);

    expect(await rowsOf(keys)).toEqual([await deletedRow(keys)]);
  });
});

describe("changing the maker", () => {
  test("moves the rights to the new phone", async () => {
    const old = newKeys();
    const next = { ...old, phone: newKey() };
    await makeGroup(old);

    expect(await changeMaker(next)).toEqual(done);
    expect(await rowsOf(next)).toEqual([await completeRow(next)]);

    expect(await deleteGroup(old)).toEqual(refused(403, "not-allowed"));
    expect(await deleteGroup(next)).toEqual(done);
  });

  test("gives the same answer again and changes nothing", async () => {
    const old = newKeys();
    const next = { ...old, phone: newKey() };
    await makeGroup(old);
    await changeMaker(next);
    const before = await rowsOf(next);

    expect(await changeMaker(next)).toEqual(done);

    expect(await rowsOf(next)).toEqual(before);
  });

  test("is refused with a wrong recovery code", async () => {
    const keys = newKeys();
    await makeGroup(keys);

    expect(
      await changeMaker({ ...keys, phone: newKey(), recovery: newKey() }),
    ).toEqual(refused(403, "not-allowed"));

    expect(await rowsOf(keys)).toEqual([await completeRow(keys)]);
  });

  test("is not undone by a late request of the old maker", async () => {
    const old = newKeys();
    const next = { ...old, phone: newKey() };
    await makeGroup(old);
    await changeMaker(next);

    expect(await makeGroup(old)).toEqual(refused(409, "code-in-use"));

    expect(await rowsOf(next)).toEqual([await completeRow(next)]);
  });
});

test("an unknown group code is not a deleted group", async () => {
  const keys = newKeys();

  expect(await deleteGroup(keys)).toEqual(refused(401, "unknown-group"));
  expect(await changeMaker(keys)).toEqual(refused(401, "unknown-group"));

  expect(await rowsOf(keys)).toEqual([]);
});

test("one group never changes another", async () => {
  const other = newKeys();
  await makeGroup(other);
  const before = await rowsOf(other);

  // Its own keys do not help with the code of the other group.
  const mine = newKeys();
  await makeGroup(mine);
  const mixed = { ...mine, group: other.group };
  expect(await makeGroup(mixed)).toEqual(refused(409, "code-in-use"));
  expect(await deleteGroup(mixed)).toEqual(refused(403, "not-allowed"));
  expect(await changeMaker(mixed)).toEqual(refused(403, "not-allowed"));

  // Even one phone with two groups changes only the one that it names.
  const sameKeys = { ...other, group: newKey() };
  await makeGroup(sameKeys);
  await changeMaker({ ...sameKeys, phone: newKey() });
  await changeMaker(sameKeys);
  await deleteGroup(sameKeys);

  expect(await rowsOf(other)).toEqual(before);
});

describe("at the same moment", () => {
  const { makeGroup, deleteGroup, changeMaker } = overlapping;
  // Several rounds, because the order of the requests is a matter of luck.
  const rounds = Array.from({ length: 10 }, (_, index) => index + 1);

  test.each(rounds)("equal requests make one group (%i)", async () => {
    const keys = newKeys();

    const answers = await Promise.all(
      Array.from({ length: 8 }, () => makeGroup(keys)),
    );

    expect(answers).toEqual(answers.map(() => done));
    expect(await rowsOf(keys)).toEqual([await completeRow(keys)]);
  });

  test.each(rounds)("one of several phones gets the code (%i)", async () => {
    const group = newKey();
    const phones = Array.from({ length: 8 }, () => ({ ...newKeys(), group }));

    const answers = await Promise.all(phones.map(makeGroup));

    const winner = answers.findIndex(({ status }) => status === 200);
    expect(answers).toEqual(
      answers.map((_, index) =>
        index === winner ? done : refused(409, "code-in-use"),
      ),
    );
    expect(await rowsOf(phones[winner])).toEqual([
      await completeRow(phones[winner]),
    ]);
  });

  test.each(rounds)("several new makers leave one maker (%i)", async () => {
    const keys = newKeys();
    await makeGroup(keys);
    const phones = Array.from({ length: 8 }, () => ({
      ...keys,
      phone: newKey(),
    }));

    const answers = await Promise.all(phones.map(changeMaker));

    expect(answers).toEqual(answers.map(() => done));
    const [row] = await rowsOf(keys);
    const makers = await Promise.all(phones.map(({ phone }) => hashOf(phone)));
    expect(makers).toContain(row.maker_hash);
    expect(row).toEqual({
      ...(await completeRow(keys)),
      maker_hash: row.maker_hash,
    });
  });

  test.each(rounds)(
    "the old maker deletes the group or loses the right, never both (%i)",
    async () => {
      const old = newKeys();
      const next = { ...old, phone: newKey() };
      await makeGroup(old);

      const [deleted, changed] = await Promise.all([
        deleteGroup(old),
        changeMaker(next),
      ]);

      if (deleted.status === 200) {
        expect(changed).toEqual(refused(410, "group-deleted"));
        expect(await rowsOf(old)).toEqual([await deletedRow(old)]);
      } else {
        expect(deleted).toEqual(refused(403, "not-allowed"));
        expect(changed).toEqual(done);
        expect(await rowsOf(next)).toEqual([await completeRow(next)]);
      }
    },
  );

  test.each(rounds)("only one of several deletions does it (%i)", async () => {
    const keys = newKeys();
    await makeGroup(keys);

    const answers = await Promise.all([
      deleteGroup(keys),
      makeGroup(keys),
      deleteGroup(keys),
      deleteGroup(keys),
    ]);

    const deletions = [answers[0], answers[2], answers[3]];
    expect(deletions.filter(({ status }) => status === 200)).toHaveLength(1);
    expect(deletions.filter(({ status }) => status === 410)).toHaveLength(2);
    // The repeated POST came before or after the deletion. It never makes the group again.
    expect([200, 410]).toContain(answers[1].status);
    expect(await rowsOf(keys)).toEqual([await deletedRow(keys)]);
  });
});

test("the database itself refuses half a group and a second one", async () => {
  const db = await database();
  const insert = db.prepare(
    "INSERT INTO groups (code_hash, maker_hash, recovery_hash, made_at) VALUES (?, ?, ?, ?)",
  );
  const code = newKey();

  await expect(insert.bind(code, "a", null, 1).run()).rejects.toThrow("CHECK");
  await expect(insert.bind(code, "a", "b", null).run()).rejects.toThrow(
    "CHECK",
  );
  await insert.bind(code, "a", "b", 1).run();
  await expect(insert.bind(code, "c", "d", 2).run()).rejects.toThrow("UNIQUE");
});

test("no key is in a table, in an answer or in a log", async () => {
  server.clearLogs();
  const old = newKeys();
  const next = { ...old, phone: newKey() };
  const stranger = { ...old, phone: newKey(), recovery: newKey() };
  const deleted = newKeys();
  const answers = [
    await makeGroup(old),
    await makeGroup(stranger),
    await changeMaker(stranger),
    await changeMaker(next),
    await deleteGroup(old),
    await deleteGroup(newKeys()),
    await makeGroup(deleted),
    await deleteGroup(deleted),
    await deleteGroup(deleted),
  ];

  const db = await database();
  const tables = await db
    // Names with "_cf_" belong to Cloudflare, and nobody else may read them.
    .prepare(
      "SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE '\\_cf\\_%' ESCAPE '\\'",
    )
    .all<{ name: string }>();
  const content = await Promise.all(
    tables.results.map(({ name }) =>
      db.prepare(`SELECT * FROM "${name}"`).all(),
    ),
  );
  const stored = JSON.stringify(content.map(({ results }) => results));
  // Shows that the search looks in the right place.
  expect(stored).toContain(await hashOf(next.phone));

  const everything =
    stored + JSON.stringify(answers) + JSON.stringify(server.getLogs());
  for (const keys of [old, next, stranger, deleted]) {
    for (const key of Object.values(keys)) {
      expect(everything).not.toContain(key);
    }
  }
});
