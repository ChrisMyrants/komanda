import { expect, test } from "vitest";
import { createGame } from "../game/createGame";
import {
  addAll,
  expectGame,
  sampleLifeChange,
  sampleNewGame,
} from "../game/testGame";
import { createGameSaver, type SaveProblem } from "./gameSaver";
import type { ChangeResult, GameStorage, SavedGame } from "./gameStorage";

const newGame = expectGame(createGame(sampleNewGame()));

/** The game after a change of life by this amount. */
function after(amount: number): SavedGame {
  const game = addAll(newGame, sampleLifeChange({ amount }));
  return { game, putAside: [], winnerPutAside: false };
}

/**
 * A storage that writes down what it is asked. Each write ends only when the test
 * says how, so that a test can do something in the middle of it.
 */
function slowStorage() {
  const calls: string[] = [];
  const endings: ((result: ChangeResult | "failed") => void)[] = [];
  function write(call: string) {
    calls.push(call);
    return new Promise<ChangeResult>((resolve, reject) =>
      endings.push((result) =>
        result === "failed" ? reject(new Error("Full")) : resolve(result),
      ),
    );
  }
  const storage: GameStorage = {
    loadOpenGame: () => Promise.resolve({ type: "no-game" }),
    takeGame: ({ game: { events } }, revision) =>
      write(`take ${revision}: ${amountOf(events[0])}`),
    saveGame: ({ game: { events } }, revision) =>
      write(`save ${revision}: ${amountOf(events[0])}`),
    closeGame: (_id, revision) => write(`close ${revision}`),
    deleteGame: (_id, revision) => write(`delete ${revision}`),
  };
  async function end(result: ChangeResult | "failed" = "done") {
    endings.shift()?.(result);
    await settle();
  }
  return { storage, calls, end };
}

const amountOf = (event: object) => "amount" in event && event.amount;

/** Lets every promise that can go on do so. */
const settle = () => new Promise((resolve) => setTimeout(resolve));

function startSaver(revision: number) {
  const problems: (SaveProblem | undefined)[] = [];
  const { storage, calls, end } = slowStorage();
  const saver = createGameSaver(
    storage,
    { saved: after(-1), revision },
    (problem) => problems.push(problem),
  );
  return { saver, calls, end, problems };
}

/** A saver that has taken the game with the change -2, as revision 2. */
async function startWithTakenGame() {
  const started = startSaver(1);
  started.saver.save(after(-2));
  await started.end();
  return started;
}

test("what changes while the game is taken waits, and only the latest is sent", async () => {
  const { saver, calls, end } = startSaver(0);
  saver.save(after(-1));
  saver.save(after(-2));
  saver.save(after(-3));
  await settle();
  expect(calls).toEqual(["take 1: -1"]);

  await end();
  expect(calls).toEqual(["take 1: -1", "save 2: -3"]);
});

test("after that, every change is sent at once and in order", async () => {
  const { saver, calls } = await startWithTakenGame();
  saver.save(after(-3));
  saver.save(after(-4));
  // Without waiting for anything: the page could be closed now.
  expect(calls).toEqual(["take 2: -2", "save 3: -3", "save 4: -4"]);
});

test("a game that was opened, or did not change, is not written", async () => {
  const { saver, calls } = startSaver(4);
  saver.save(after(-1));
  expect(calls).toEqual([]);

  saver.save(after(-2));
  saver.save(after(-2));
  expect(calls).toEqual(["take 5: -2"]);
});

test("after a failure, the next change is saved, and also the same state", async () => {
  const { saver, calls, end, problems } = startSaver(1);
  saver.save(after(-2));
  await end("failed");
  saver.save(after(-2));
  await end();
  saver.save(after(-3));
  await end("failed");
  saver.save(after(-4));
  await end();
  expect(calls).toEqual([
    "take 2: -2",
    "take 2: -2",
    "save 3: -3",
    "save 4: -4",
  ]);
  expect(problems).toEqual(["failed", undefined, "failed", undefined]);
});

test("closing first writes what could not be saved", async () => {
  const { saver, calls, end } = await startWithTakenGame();
  saver.save(after(-3));
  await end("failed");
  void saver.close();
  await settle();
  await end();
  expect(calls.slice(1)).toEqual(["save 3: -3", "save 4: -3", "close 4"]);
});

test("closing after an older failure does not write the older state", async () => {
  const { saver, calls, end } = await startWithTakenGame();
  saver.save(after(-3));
  saver.save(after(-4));
  await end("failed");
  await end();
  void saver.close();
  await settle();
  expect(calls.slice(1)).toEqual(["save 3: -3", "save 4: -4", "close 4"]);
});

test("nothing is written any more after a change elsewhere", async () => {
  const { saver, calls, end, problems } = startSaver(1);
  saver.save(after(-2));
  await end("changed-elsewhere");
  saver.save(after(-3));
  await settle();
  expect(calls).toEqual(["take 2: -2"]);
  expect(problems).toEqual(["changed-elsewhere"]);
});

test("deleting waits for the writes before it, and says how it went", async () => {
  const { saver, calls, end } = await startWithTakenGame();
  saver.save(after(-3));
  const deleted = saver.delete();
  await settle();
  expect(calls).toHaveLength(2);
  await end();
  await end("changed-elsewhere");
  expect(calls.slice(1)).toEqual(["save 3: -3", "delete 3"]);
  expect(await deleted).toBe("changed-elsewhere");
});

test("a game that could never be saved is not deleted either", async () => {
  const { saver, calls, end } = startSaver(0);
  saver.save(after(-1));
  await end("failed");
  expect(await saver.delete()).toBeUndefined();
  expect(calls).toEqual(["take 1: -1"]);
});
