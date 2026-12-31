import { expect, test } from "vitest";
import { createGame } from "../game/createGame";
import type { Game } from "../game/game";
import {
  addAll,
  expectGame,
  sampleDraw,
  sampleLifeChange,
  sampleNewGame,
} from "../game/testGame";
import {
  createGameFile,
  LARGEST_FILE_BYTES,
  MOST_EVENTS,
  readGameFile,
} from "./gameFile";
import { createRecord } from "./gameRecord";
import type { SavedGame } from "./gameStorage";

const NOW = new Date(2026, 11, 30, 21, 30);

/** A saved game that loses this much life in its only event. */
function saved(id: string, amount = -3): SavedGame {
  const game = addAll(
    expectGame(createGame(sampleNewGame({ id }))),
    sampleLifeChange({ amount }),
  );
  return { game, putAside: ['["p1","life"]'], winnerPutAside: true };
}

function record(id: string, amount?: number) {
  return createRecord(saved(id, amount), "tab");
}

/** A record whose game has something wrong. */
function wrongRecord(
  id: string,
  changes: Partial<Record<keyof Game, unknown>>,
) {
  const good = record(id);
  return { ...good, game: { ...good.game, ...changes } };
}

/** A file as the first version writes it. It is written out: such files must stay readable. */
function fileWith(games: unknown, changes: object = {}) {
  const content = { app: "komanda", version: 1, games, ...changes };
  return new Blob([JSON.stringify(content)]);
}

test("a file has every record as it is, its own version and the date", async () => {
  const records = [
    record("one"),
    { id: "newer", version: 7, savedBy: "x", match: { any: ["thing"] } },
    { id: "damaged", game: null },
  ];
  const file = await createGameFile(records, NOW);

  expect(file.name).toBe("komanda-2026-12-30.json");
  expect(JSON.parse(await file.text())).toStrictEqual({
    app: "komanda",
    version: 1,
    games: records,
  });
});

test("the date in the name has two digits for the month and the day", async () => {
  const file = await createGameFile([], new Date(2027, 0, 5, 0, 10));
  expect(file.name).toBe("komanda-2027-01-05.json");
});

// More than one part, so that no game is lost between two of them.
test("all games of a file come back unchanged and in order", async () => {
  const ids = Array.from({ length: 45 }, (_, index) => `game-${index}`);
  const file = await createGameFile(
    ids.map((id) => record(id)),
    NOW,
  );
  expect(await readGameFile(file)).toStrictEqual({
    ok: true,
    games: ids.map((id) => saved(id)),
    unreadable: 0,
  });
});

const text = JSON.stringify({ app: "komanda", version: 1, games: [] });
test.each([
  { problem: "empty", content: "" },
  { problem: "empty", content: " \n" },
  { problem: "not-from-app", content: "holiday photo" },
  { problem: "not-from-app", content: "null" },
  { problem: "not-from-app", content: "[]" },
  { problem: "not-from-app", content: '{"version":1,"games":[]}' },
  { problem: "not-from-app", content: '{"app":"other","version":1}' },
  // The end is missing.
  { problem: "damaged", content: text.slice(0, -2) },
  { problem: "damaged", content: '{"app":"komanda"}' },
  { problem: "damaged", content: text.replace("1", '"1"') },
  { problem: "damaged", content: text.replace("1", "0") },
  { problem: "damaged", content: text.replace("[]", "{}") },
  { problem: "newer-version", content: text.replace("1", "2") },
  // The other fields may have other names by then.
  { problem: "newer-version", content: '{"app":"komanda","version":2}' },
])("a file is refused: $problem, $content", async ({ problem, content }) => {
  expect(await readGameFile(new Blob([content]))).toEqual({
    ok: false,
    problem,
  });
});

test("a file can have 50 MB, and not one byte more", async () => {
  const spaces = " ".repeat(LARGEST_FILE_BYTES - text.length);
  expect(LARGEST_FILE_BYTES).toBe(50_000_000);
  expect(await readGameFile(new Blob([text, spaces]))).toMatchObject({
    ok: true,
  });
  expect(await readGameFile(new Blob([text, spaces, " "]))).toEqual({
    ok: false,
    problem: "too-large",
  });
});

test("a file that the phone does not hand over is refused", async () => {
  const file = new Blob([text]);
  file.text = () => Promise.reject(new DOMException("", "NotReadableError"));
  expect(await readGameFile(file)).toEqual({
    ok: false,
    problem: "not-readable",
  });
});

const lifeChange = sampleLifeChange();
let deepList: unknown = 1;
for (let i = 0; i < 1000; i++) deepList = [deepList];

test.each([
  { name: "nothing", bad: null },
  { name: "a text", bad: "game" },
  { name: "a newer version", bad: { ...record("bad"), version: 2 } },
  { name: "another ID outside", bad: { ...record("bad"), id: "other" } },
  { name: "no players", bad: wrongRecord("bad", { players: [] }) },
  {
    name: "an unknown type of event",
    bad: wrongRecord("bad", {
      events: [lifeChange, { ...lifeChange, id: "2", type: "energy-change" }],
    }),
  },
  {
    name: "a draw with a winner",
    bad: wrongRecord("bad", { events: [{ ...sampleDraw(), winnerId: "p1" }] }),
  },
  {
    name: "an event against the rules",
    bad: wrongRecord("bad", { events: [{ ...lifeChange, amount: 0 }] }),
  },
  {
    name: "an event with lists inside lists",
    bad: wrongRecord("bad", { events: [{ ...lifeChange, more: deepList }] }),
  },
])("one bad game does not stop the good ones: $name", async ({ bad }) => {
  const file = fileWith([record("one"), bad, record("two")]);
  expect(await readGameFile(file)).toStrictEqual({
    ok: true,
    games: [saved("one"), saved("two")],
    unreadable: 1,
  });
});

test("a game can have 5000 events, and not one more", async () => {
  const events = Array.from({ length: MOST_EVENTS + 1 }, (_, index) =>
    sampleLifeChange({ id: `event-${index}` }),
  );
  expect(MOST_EVENTS).toBe(5000);
  const file = fileWith([
    wrongRecord("too long", { events }),
    wrongRecord("long", { events: events.slice(1) }),
  ]);
  const content = await readGameFile(file);
  expect(content).toMatchObject({
    games: [{ game: { id: "long" } }],
    unreadable: 1,
  });
});

test("a game that is twice in the file counts once, and the first one is used", async () => {
  const file = fileWith([record("one", -1), record("two"), record("one", -2)]);
  expect(await readGameFile(file)).toStrictEqual({
    ok: true,
    games: [saved("one", -1), saved("two")],
    unreadable: 0,
  });
});

test("a note comes back from a file, and a wrong one counts as a damaged game", async () => {
  const withNote = { ...saved("one"), note: "Line 1\nLine 2 🐉 <b>" };
  const records = [
    createRecord(withNote, "tab"),
    { ...record("wrong"), note: 5 },
    { ...record("too long"), note: "x".repeat(501) },
  ];
  expect(await readGameFile(await createGameFile(records, NOW))).toStrictEqual({
    ok: true,
    games: [withNote],
    unreadable: 2,
  });
});

test("a damaged game does not hide a good one with the same ID", async () => {
  const file = fileWith([wrongRecord("one", { events: 1 }), record("one")]);
  expect(await readGameFile(file)).toStrictEqual({
    ok: true,
    games: [saved("one")],
    unreadable: 1,
  });
});
