import { expect, test } from "vitest";
import { createGame } from "../game/createGame";
import {
  addAll,
  expectGame,
  sampleLifeChange,
  sampleNewGame,
} from "../game/testGame";
import { createGameSaver, type SaveProblem } from "./gameSaver";
import type {
  ChangeResult,
  GameStorage,
  SavedGame,
  StoredGame,
} from "./gameStorage";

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
    saveGame: ({ game: { events } }, isOnScreen) =>
      write(`save ${amountOf(events[0])}${isOnScreen ? "" : ", left"}`),
    closeGame: () => write("close"),
    deleteGame: () => write("delete"),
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

function startSaver(status: StoredGame["status"]) {
  const problems: (SaveProblem | undefined)[] = [];
  const { storage, calls, end } = slowStorage();
  const saver = createGameSaver(
    storage,
    { saved: after(-1), status },
    (problem) => problems.push(problem),
  );
  return { saver, calls, end, problems };
}

test.each(["new", "taken", "not-taken"] as const)(
  "every change of a %s game is sent at once and in order",
  (status) => {
    const { saver, calls } = startSaver(status);
    saver.save(after(-2));
    saver.save(after(-3));
    saver.save(after(-4));
    // Without waiting for anything: the page could be closed now.
    expect(calls).toEqual(["save -2", "save -3", "save -4"]);
  },
);

test("only a new game is written before it changes", () => {
  const started = startSaver("new");
  started.saver.save(after(-1));
  expect(started.calls).toEqual(["save -1"]);

  const { saver, calls } = startSaver("taken");
  saver.save(after(-1));
  expect(calls).toEqual([]);
  saver.save(after(-2));
  saver.save(after(-2));
  expect(calls).toEqual(["save -2"]);
});

test("after a failure, the next change is saved, and also the same state", async () => {
  const { saver, calls, end, problems } = startSaver("taken");
  saver.save(after(-2));
  await end("failed");
  saver.save(after(-2));
  await end();
  saver.save(after(-3));
  await end("failed");
  saver.save(after(-4));
  await end();
  expect(calls).toEqual(["save -2", "save -2", "save -3", "save -4"]);
  expect(problems).toEqual(["failed", undefined, "failed", undefined]);
});

test("closing first writes what could not be saved, as a game that was left", async () => {
  const { saver, calls, end } = startSaver("taken");
  saver.save(after(-3));
  void saver.close();
  // The answer comes when the next game may already be on the screen.
  await end("failed");
  await end();
  expect(calls).toEqual(["save -3", "save -3, left", "close"]);
});

test("closing after an older failure does not write the older state", async () => {
  const { saver, calls, end } = startSaver("taken");
  saver.save(after(-3));
  saver.save(after(-4));
  await end("failed");
  await end();
  void saver.close();
  await settle();
  expect(calls).toEqual(["save -3", "save -4", "close"]);
});

test("nothing is written any more after the game was opened elsewhere", async () => {
  const { saver, calls, end, problems } = startSaver("taken");
  saver.save(after(-2));
  await end("opened-elsewhere");
  saver.save(after(-3));
  void saver.close();
  await settle();
  expect(calls).toEqual(["save -2", "close"]);
  expect(problems).toEqual(["opened-elsewhere"]);
});

test("deleting waits for the writes before it, and says how it went", async () => {
  const { saver, calls, end } = startSaver("taken");
  saver.save(after(-3));
  const deleted = saver.delete();
  await settle();
  expect(calls).toHaveLength(1);
  await end();
  await end("opened-elsewhere");
  expect(calls).toEqual(["save -3", "delete"]);
  expect(await deleted).toBe("opened-elsewhere");
});

test("a game that could never be saved is not deleted either", async () => {
  const { saver, calls, end } = startSaver("new");
  saver.save(after(-1));
  await end("failed");
  expect(await saver.delete()).toBeUndefined();
  expect(calls).toEqual(["save -1"]);
});
