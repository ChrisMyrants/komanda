import {
  APP,
  ENDED_TABS,
  GAMES,
  LONGEST_WAIT_MS,
  resultOf,
  runTransaction,
} from "./database";
import {
  createRecord,
  fieldsOf,
  readPastGame,
  readRecord,
  sortNewestFirst,
} from "./gameRecord";
import type { ChangeResult, GameStorage, OpenedGame } from "./gameStorage";

/** The key in the store APP with the ID of the open game. */
const OPEN_GAME = "open-game";

/** Different in every tab, and after every reload. */
const tabId = crypto.getRandomValues(new Uint32Array(4)).join("-");

/** Stands where the ID of a tab would be, in the mark of a game that was deleted. */
const DELETED = "deleted";

/** More than fit on a screen, but quick to check, also on a slow phone. */
const GAMES_PER_PART = 20;

/**
 * The games that this tab could load but not take, by ID, with their record as text. As
 * long as the record is still the same, no other tab has taken or changed the game.
 */
const notTaken = new Map<string, string>();

/**
 * Saves the games on the device, in the database of the browser.
 *
 * Two things make this harder than writing a record. A phone can close the page right
 * after a tap, before the browser has answered anything. And a second tab can have the
 * same game open. So a tab takes the game while loading it. After that every change is
 * sent at once, together with its own check, and the browser refuses it if a newer tab
 * has taken the game.
 */
export const indexedDbStorage: GameStorage = {
  loadOpenGame: () => takeGame(),

  openGame: (gameId) => takeGame(gameId),

  async saveGame(saved, isOnScreen) {
    const gameId = saved.game.id;
    function put(transaction: IDBTransaction) {
      transaction.objectStore(GAMES).put(createRecord(saved, tabId));
      if (isOnScreen) transaction.objectStore(APP).put(gameId, OPEN_GAME);
    }

    if (notTaken.has(gameId)) {
      const result = await changeGame(gameId, put);
      if (result === "done") notTaken.delete(gameId);
      return result;
    }

    const mark = [gameId, tabId];
    try {
      // Nothing here waits for an answer, and commit() says that nothing follows. So
      // all of it reaches the browser at once, before the page can be closed.
      await runTransaction("readwrite", async (transaction) => {
        const endedTabs = transaction.objectStore(ENDED_TABS);
        // `add` fails if the mark is already there, and then the whole transaction
        // is undone. That is the check that the game still belongs to this tab.
        endedTabs.add(true, mark);
        endedTabs.delete(mark);
        put(transaction);
        transaction.commit();
      });
      return "done";
    } catch (error) {
      const { name } = error as DOMException;
      if (name === "ConstraintError") return findWhoEndedThisTab(gameId);
      throw error;
    }
  },

  closeGame(gameId) {
    return changeGame(gameId, (transaction) =>
      forgetOpenGame(transaction, gameId),
    );
  },

  deleteGame(gameId) {
    return changeGame(gameId, (transaction) => {
      transaction.objectStore(GAMES).delete(gameId);
      return forgetOpenGame(transaction, gameId);
    });
  },

  async *loadPastGames() {
    // All of them at once, and without the right to write.
    const records: unknown[] = await withLimit((limit) =>
      runTransaction(
        "readonly",
        (transaction) => resultOf(transaction.objectStore(GAMES).getAll()),
        limit,
      ),
    );
    const newestFirst = sortNewestFirst(records);
    for (let i = 0; i < newestFirst.length; i += GAMES_PER_PART) {
      yield newestFirst.slice(i, i + GAMES_PER_PART).map(readPastGame);
      // Lets the browser show this part and handle taps before the next one.
      await new Promise((resolve) => setTimeout(resolve));
    }
  },

  deletePastGame(gameId) {
    return withLimit((limit) =>
      runTransaction(
        "readwrite",
        async (transaction) => {
          const record = await getGame(transaction, gameId);
          const endedTabs = transaction.objectStore(ENDED_TABS);
          // The tab that has the game can no longer save it. A tab that could not take
          // the game is unknown here, so there is also a mark for everyone.
          endedTabs.put(true, [gameId, String(fieldsOf(record).savedBy)]);
          endedTabs.put(true, [gameId, DELETED]);
          transaction.objectStore(GAMES).delete(gameId);
          await forgetOpenGame(transaction, gameId);
        },
        limit,
      ),
    );
  },
};

/** Stops the work when the database does not answer, so that nothing happens later. */
async function withLimit<Result>(
  work: (limit: AbortSignal) => Promise<Result>,
): Promise<Result> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), LONGEST_WAIT_MS);
  try {
    return await work(limit.signal);
  } finally {
    clearTimeout(timer);
  }
}

/** Opens this game, or without an ID the one that was open. */
function takeGame(gameId?: string): Promise<OpenedGame> {
  return withLimit(async (limit) => {
    const read = (transaction: IDBTransaction) =>
      readAndTake(transaction, gameId);
    try {
      return await runTransaction("readwrite", read, limit);
    } catch {
      limit.throwIfAborted();
      // A full device cannot write that this tab has the game, but it can still read.
      return await runTransaction("readonly", read, limit);
    }
  });
}

/** Reads a game, and takes it for this tab if the transaction may write. */
async function readAndTake(
  transaction: IDBTransaction,
  chosenId: string | undefined,
): Promise<OpenedGame> {
  const app = transaction.objectStore(APP);
  const gameId: unknown = chosenId ?? (await resultOf(app.get(OPEN_GAME)));
  if (typeof gameId !== "string") return { type: "no-game" };
  const record = await getGame(transaction, gameId);
  if (record === undefined) return { type: "no-game" };

  const result = readRecord(record);
  // Not taken either: a record that this app cannot read must stay as it is.
  if (!result.ok) {
    return { type: "unreadable", gameId, reason: result.reason };
  }

  const { saved } = result;
  if (transaction.mode === "readonly") {
    notTaken.set(gameId, JSON.stringify(record));
    return { type: "game", saved, status: "not-taken" };
  }
  endOtherTab(transaction, gameId, record);
  transaction.objectStore(GAMES).put({ ...fieldsOf(record), savedBy: tabId });
  if (chosenId !== undefined) app.put(gameId, OPEN_GAME);
  notTaken.delete(gameId);
  return { type: "game", saved, status: "taken" };
}

function getGame(
  transaction: IDBTransaction,
  gameId: string,
): Promise<unknown> {
  return resultOf(transaction.objectStore(GAMES).get(gameId));
}

/**
 * Changes a game only if it belongs to this tab, or could not be taken before and is
 * still the same. The check and the change are one transaction, so no other tab can
 * come between them. A game that is gone was deleted in the list of another tab, which
 * leaves a mark, or someone cleared the data of the browser. Then it belongs to nobody.
 */
function changeGame(
  gameId: string,
  change: (transaction: IDBTransaction) => Promise<void> | void,
): Promise<ChangeResult> {
  return runTransaction("readwrite", async (transaction) => {
    const record = await getGame(transaction, gameId);
    if (record !== undefined) {
      const isSame = notTaken.get(gameId) === JSON.stringify(record);
      if (fieldsOf(record).savedBy !== tabId && !isSame) {
        return "opened-elsewhere";
      }
      endOtherTab(transaction, gameId, record);
    } else if (await isMarkedAsDeleted(transaction, gameId)) {
      return "deleted-elsewhere";
    }
    await change(transaction);
    return "done";
  });
}

/** This tab cannot save the game any more. Says whether it was opened or deleted. */
async function findWhoEndedThisTab(gameId: string): Promise<ChangeResult> {
  const isDeleted = await runTransaction("readonly", (transaction) =>
    isMarkedAsDeleted(transaction, gameId),
  ).catch(() => false);
  return isDeleted ? "deleted-elsewhere" : "opened-elsewhere";
}

async function isMarkedAsDeleted(transaction: IDBTransaction, gameId: string) {
  const endedTabs = transaction.objectStore(ENDED_TABS);
  return (await resultOf(endedTabs.get([gameId, DELETED]))) !== undefined;
}

/** Leaves a mark for the tab that had the game: it must not save it any more. */
function endOtherTab(
  transaction: IDBTransaction,
  gameId: string,
  record: unknown,
) {
  const endedTabs = transaction.objectStore(ENDED_TABS);
  const { savedBy } = fieldsOf(record);
  if (savedBy !== tabId) endedTabs.put(true, [gameId, String(savedBy)]);
  // In development a tab loads twice, and another tab can come in between.
  endedTabs.delete([gameId, tabId]);
}

/** Another game may be open in the meantime. That one stays open. */
async function forgetOpenGame(transaction: IDBTransaction, gameId: string) {
  const app = transaction.objectStore(APP);
  const openGameId: unknown = await resultOf(app.get(OPEN_GAME));
  if (openGameId === gameId) app.delete(OPEN_GAME);
}
