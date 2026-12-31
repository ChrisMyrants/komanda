import { afterEach, expect, test, vi } from "vitest";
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
    // Only the setup screen and the list of past games use these.
    openGame: () => Promise.reject(new Error("Not used here")),
    loadPastGames: () => {
      throw new Error("Not used here");
    },
    loadGamesForNames: () => Promise.reject(new Error("Not used here")),
    deletePastGame: () => Promise.reject(new Error("Not used here")),
    exportGames: () => Promise.reject(new Error("Not used here")),
    importGames: () => Promise.reject(new Error("Not used here")),
  };
  async function end(result: ChangeResult | "failed" = "done") {
    endings.shift()?.(result);
    await settle();
  }
  /** The newest write ends first. */
  async function endLast(result: ChangeResult | "failed") {
    endings.pop()?.(result);
    await settle();
  }
  return { storage, calls, end, endLast };
}

const amountOf = (event: object) => "amount" in event && event.amount;

/** Lets every promise that can go on do so. */
const settle = () =>
  vi.isFakeTimers()
    ? vi.advanceTimersByTimeAsync(0)
    : new Promise((resolve) => setTimeout(resolve));

const ignore = () => {};

afterEach(() => {
  vi.useRealTimers();
});

function startSaver(status: StoredGame["status"]) {
  const problems: (SaveProblem | undefined)[] = [];
  const { storage, calls, end, endLast } = slowStorage();
  const saver = createGameSaver(
    storage,
    { saved: after(-1), status },
    (problem) => problems.push(problem),
  );
  return { saver, calls, end, endLast, problems };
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
  void saver.close(ignore);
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
  void saver.close(ignore);
  await settle();
  expect(calls).toEqual(["save -3", "save -4", "close"]);
});

test("nothing is written any more after the game was opened elsewhere", async () => {
  const { saver, calls, end, problems } = startSaver("taken");
  saver.save(after(-2));
  await end("opened-elsewhere");
  saver.save(after(-3));
  void saver.close(ignore);
  await settle();
  expect(calls).toEqual(["save -2", "close"]);
  expect(problems).toEqual(["opened-elsewhere"]);
});

test.each(["opened-elsewhere", "deleted-elsewhere"] as const)(
  "'%s' stays after a later failure",
  async (result) => {
    const { saver, end, problems } = startSaver("taken");
    saver.save(after(-2));
    saver.save(after(-3));
    await end(result);
    await end("failed");
    expect(problems).toEqual([result]);
  },
);

test("deleting waits for the writes before it, and says how it went", async () => {
  const { saver, calls, end } = startSaver("taken");
  saver.save(after(-3));
  const deleted = saver.delete(ignore);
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
  expect(await saver.delete(ignore)).toBeUndefined();
  expect(calls).toEqual(["save -1"]);
});

test("a save without an answer is reported after 5 seconds, also while taps go on", async () => {
  vi.useFakeTimers();
  const { saver, calls, end, problems } = startSaver("taken");
  for (let second = 0; second < 5; second++) {
    saver.save(after(-2 - second));
    expect(problems).toEqual([]);
    await vi.advanceTimersByTimeAsync(1000);
  }
  expect(problems).toEqual(["failed"]);

  // Play goes on, and every change is still sent at once.
  saver.save(after(-7));
  expect(calls).toHaveLength(6);

  // The late answers come. Only the newest state makes the problem go away.
  for (let answer = 0; answer < 5; answer++) await end();
  expect(problems).not.toContain(undefined);
  await end();
  expect(problems.at(-1)).toBeUndefined();

  // An answer in time stops the clock.
  const { length } = problems;
  await vi.advanceTimersByTimeAsync(60_000);
  expect(problems).toHaveLength(length);
});

test("saves that are slow, but answered in time, are not reported", async () => {
  vi.useFakeTimers();
  const { saver, end, problems } = startSaver("taken");
  saver.save(after(-2));
  await vi.advanceTimersByTimeAsync(4000);
  saver.save(after(-3));
  await end();
  await vi.advanceTimersByTimeAsync(4000);
  await end();
  expect(problems).toEqual([undefined]);
});

test("a phone that was locked gives the answer a moment to arrive first", async () => {
  vi.useFakeTimers();
  const { saver, end, problems } = startSaver("taken");
  saver.save(after(-2));
  // After an hour the timer that was due runs, and only then the answer comes.
  vi.setSystemTime(Date.now() + 3_600_000);
  vi.advanceTimersToNextTimer();
  await end();
  await vi.advanceTimersByTimeAsync(60_000);
  expect(problems).toEqual([undefined]);
});

test("an older save that works does not hide that a newer one failed", async () => {
  const { saver, endLast, end, problems } = startSaver("taken");
  saver.save(after(-2));
  saver.save(after(-3));
  await endLast("failed");
  await end();
  expect(problems).toEqual(["failed"]);
  saver.save(after(-3));
  await end();
  expect(problems).toEqual(["failed", undefined]);
});

test("an older save that fails after a newer one worked is no problem", async () => {
  const { saver, endLast, end, problems } = startSaver("taken");
  saver.save(after(-2));
  saver.save(after(-3));
  await endLast("done");
  await end("failed");
  expect(problems).toEqual([undefined]);
});

test("closing without an answer says so, and goes on when the answer comes", async () => {
  vi.useFakeTimers();
  const { saver, calls, end, problems } = startSaver("taken");
  const left: (SaveProblem | undefined)[] = [];
  saver.save(after(-3));
  void saver.close((problem) => left.push(problem));
  await vi.advanceTimersByTimeAsync(5000);
  expect(left).toEqual(["failed"]);
  expect(calls).toEqual(["save -3"]);

  await end();
  expect(left).toEqual(["failed", undefined]);
  // The same when the closing itself gets no answer.
  await vi.advanceTimersByTimeAsync(5000);
  expect(left).toEqual(["failed", undefined, "failed"]);
  await end();
  expect(left).toEqual(["failed", undefined, "failed", undefined]);
  expect(calls).toEqual(["save -3", "close"]);
  expect(problems).toEqual([]);
});

test("closing a game that still cannot be saved leaves the problem", async () => {
  const { saver, calls, end } = startSaver("taken");
  const left: (SaveProblem | undefined)[] = [];
  saver.save(after(-3));
  void saver.close((problem) => left.push(problem));
  await end("failed");
  await end("failed");
  await end();
  expect(calls).toEqual(["save -3", "save -3, left", "close"]);
  expect(left).toEqual(["failed", "failed"]);
});

test("deleting without an answer says so, and still deletes later", async () => {
  vi.useFakeTimers();
  const { saver, calls, end } = startSaver("new");
  saver.save(after(-1));
  const onSlow = vi.fn();
  const deleted = saver.delete(onSlow);
  await vi.advanceTimersByTimeAsync(4999);
  expect(onSlow).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(1);
  expect(onSlow).toHaveBeenCalledOnce();
  expect(calls).toEqual(["save -1"]);

  // The late save put the game on the device, so now there is something to delete.
  await end();
  await end();
  expect(calls).toEqual(["save -1", "delete"]);
  expect(await deleted).toBeUndefined();
});
