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
    saveGame: ({ game: { events } }, revision) =>
      write(`save ${amountOf(events[0])} on ${revision}`),
    closeGame: (_id, revision) => write(`close on ${revision}`),
    deleteGame: (_id, revision) => write(`delete on ${revision}`),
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

test("one write at a time, and then only the latest state", async () => {
  const { saver, calls, end } = startSaver(0);
  saver.save(after(-1));
  await settle();
  saver.save(after(-2));
  saver.save(after(-3));
  await settle();
  expect(calls).toEqual(["save -1 on 0"]);

  await end();
  await end();
  expect(calls).toEqual(["save -1 on 0", "save -3 on 1"]);
});

test("a game that was opened, or did not change, is not written", async () => {
  const { saver, calls } = startSaver(4);
  saver.save(after(-1));
  await settle();
  expect(calls).toEqual([]);

  saver.save(after(-2));
  saver.save(after(-2));
  await settle();
  expect(calls).toEqual(["save -2 on 4"]);
});

test("after a write that failed, the next change is saved", async () => {
  const { saver, calls, end, problems } = startSaver(1);
  saver.save(after(-2));
  await settle();
  await end("failed");
  expect(problems).toEqual(["failed"]);

  saver.save(after(-3));
  await settle();
  await end();
  expect(calls).toEqual(["save -2 on 1", "save -3 on 1"]);
  expect(problems).toEqual(["failed", undefined]);
});

test("closing first writes what is not saved yet", async () => {
  const { saver, calls, end } = startSaver(1);
  saver.save(after(-2));
  await settle();
  await end("failed");
  void saver.close();
  await settle();
  await end();
  expect(calls).toEqual(["save -2 on 1", "save -2 on 1", "close on 2"]);
});

test("nothing is written any more after a change elsewhere", async () => {
  const { saver, calls, end, problems } = startSaver(1);
  saver.save(after(-2));
  await settle();
  await end("changed-elsewhere");
  saver.save(after(-3));
  await settle();
  expect(calls).toEqual(["save -2 on 1"]);
  expect(problems).toEqual(["changed-elsewhere"]);
});

test("deleting waits for the write before it, and says how it went", async () => {
  const { saver, calls, end } = startSaver(1);
  saver.save(after(-2));
  await settle();
  const deleted = saver.delete();
  await end();
  await end("changed-elsewhere");
  expect(calls).toEqual(["save -2 on 1", "delete on 2"]);
  expect(await deleted).toBe("changed-elsewhere");
});

test("a game that could never be saved is not deleted either", async () => {
  const { saver, calls, end } = startSaver(0);
  saver.save(after(-1));
  await settle();
  await end("failed");
  expect(await saver.delete()).toBeUndefined();
  expect(calls).toEqual(["save -1 on 0"]);
});
