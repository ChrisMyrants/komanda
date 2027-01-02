import { afterAll, beforeAll, expect, test } from "vitest";
import firstMigration from "../migrations/0001_groups.sql?raw";
import { database, server, startServer } from "./api";

beforeAll(startServer);
afterAll(() => server.close());

test("0002 keeps the groups that a database already has", async () => {
  const db = await database();
  // Back to the state after the first migration.
  await db.batch([
    db.prepare("DROP TABLE games"),
    db.prepare("DROP TABLE groups"),
    db.prepare(firstMigration),
    db.prepare("DELETE FROM d1_migrations WHERE name <> '0001_groups.sql'"),
  ]);
  await db
    .prepare(
      `INSERT INTO groups (id, code_hash, maker_hash, recovery_hash, made_at)
       VALUES (3, 'living', 'maker', 'recovery', 1800000000000),
         (7, 'deleted', NULL, NULL, NULL)`,
    )
    .run();

  await server.getWorker<{ DB: D1Database }>().applyD1Migrations("DB");

  const { results } = await db.prepare("SELECT * FROM groups").all();
  expect(results).toEqual([
    {
      id: 3,
      code_hash: "living",
      maker_hash: "maker",
      recovery_hash: "recovery",
      made_at: 1_800_000_000_000,
      last_change: 0,
    },
    {
      id: 7,
      code_hash: "deleted",
      maker_hash: null,
      recovery_hash: null,
      made_at: null,
      last_change: null,
    },
  ]);
});
