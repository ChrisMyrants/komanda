import type { Game } from "../game/game";
import {
  APP,
  ENDED_TABS,
  GAMES,
  LONGEST_WAIT_MS,
  resultOf,
  runTransaction,
} from "./database";
import { createGameFile, readGameFile } from "./gameFile";
import {
  createRecord,
  fieldsOf,
  readPastGame,
  readRecord,
  sortNewestFirst,
  type GameRecord,
} from "./gameRecord";
import type {
  ChangeResult,
  GameStorage,
  OpenedGame,
  SavedGame,
} from "./gameStorage";
import { GAMES_PER_PART, inParts } from "./inParts";

/** The key in the store APP with the ID of the open game. */
const OPEN_GAME = "open-game";

/** Few enough that neither a save nor someone who types notices one read of this size. */
const GAMES_PER_SHORT_READ = 5;

/** Different in every tab, and after every reload. */
const tabId = createRandomId();

/** Stands where the ID of a tab would be, in the mark of a game that was deleted. */
const DELETED = "deleted";

/**
 * The games that this tab could load but not take, by ID, with their record as text. As
 * long as the record is still the same, no other tab has taken or changed the game.
 */
const notTaken = new Map<string, string>();

/** The last change of each game, by ID, until this tab has saved it. */
const notSaved = new Map<string, SavedGame>();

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
    notSaved.set(gameId, saved);
    const result = await sendGame(saved, isOnScreen);
    // Also when another tab has the game: then the page says that nothing is saved.
    if (notSaved.get(gameId) === saved) notSaved.delete(gameId);
    return result;
  },

  closeGame(gameId) {
    return changeGame(gameId, (transaction) =>
      forgetOpenGame(transaction, gameId),
    );
  },

  async deleteGame(gameId) {
    const result = await changeGame(gameId, (transaction) => {
      transaction.objectStore(GAMES).delete(gameId);
      return forgetOpenGame(transaction, gameId);
    });
    notSaved.delete(gameId);
    return result;
  },

  async *loadPastGames() {
    const newestFirst = sortNewestFirst(await readAllRecords());
    for await (const part of inParts(newestFirst)) yield part.map(readPastGame);
  },

  loadGamesForNames(stop) {
    return withLimit(async (limit, startAgain) => {
      const games: Game[] = [];
      let lastId: IDBValidKey | undefined;
      while (true) {
        const records = await readFewRecords(lastId, limit);
        startAgain();
        for (const past of records.map(readPastGame)) {
          if (past.type === "game") games.push(past.game);
        }
        if (records.length < GAMES_PER_SHORT_READ) return games;
        // Every record has an ID, because the database finds it by that.
        lastId = fieldsOf(records.at(-1)).id as IDBValidKey;
      }
    }, stop);
  },

  async deletePastGame(gameId) {
    await withLimit((limit) =>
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
    notSaved.delete(gameId);
  },

  async exportGames() {
    // The browser lets this wait for every change that was sent before. A change that
    // failed, and is perhaps being tried again, is not in the records.
    const records = await readAllRecords();
    const isMissingChanges = notSaved.size > 0;
    const file = await createGameFile(records, new Date());
    return { file, gameCount: records.length, isMissingChanges };
  },

  async importGames(file) {
    // All the slow work comes first. While a transaction is open, other tabs wait.
    const content = await readGameFile(file);
    if (!content.ok) return { type: "refused", problem: content.problem };
    const { games, unreadable } = content;

    // The games belong to no tab until one opens them. The file can have the ID of a
    // living tab, so that one is not used. It is a new one each time: otherwise a game
    // that is deleted and loaded again would look unchanged to a tab in `notTaken`.
    const nobody = `imported-${createRandomId()}`;
    const records = games.map((saved) => createRecord(saved, nobody));

    return withLimit(async (limit, startAgain) => {
      try {
        const added = await runTransaction(
          "readwrite",
          (transaction) => addMissingGames(transaction, records, startAgain),
          limit,
        );
        const alreadyHere = records.length - added;
        return { type: "loaded", added, alreadyHere, unreadable };
      } catch {
        // After the limit nobody knows: the answer may only be late.
        return { type: limit.aborted ? "unknown" : "failed" };
      }
    });
  },
};

/** All of them at once, and without the right to write. */
function readAllRecords(): Promise<unknown[]> {
  return withLimit((limit) =>
    runTransaction(
      "readonly",
      (transaction) => resultOf(transaction.objectStore(GAMES).getAll()),
      limit,
    ),
  );
}

/**
 * The records that come after this ID, but only a few. Each call is a transaction of its
 * own: a save has to wait for the one that is running, in every tab, and is lost if its
 * page is closed before. Between two calls the save gets its turn.
 */
function readFewRecords(
  lastId: IDBValidKey | undefined,
  limit: AbortSignal,
): Promise<unknown[]> {
  return runTransaction(
    "readonly",
    (transaction) => {
      const range =
        lastId === undefined ? null : IDBKeyRange.lowerBound(lastId, true);
      const games = transaction.objectStore(GAMES);
      const records = resultOf(games.getAll(range, GAMES_PER_SHORT_READ));
      // Nothing follows, so the browser can end it without waiting for this page, which
      // may be slow.
      transaction.commit();
      return records;
    },
    limit,
    "keep-connection",
  );
}

/**
 * Adds the games whose ID is not on the device, and returns how many. The look and the
 * adding are one transaction, so no other tab can come between them.
 */
async function addMissingGames(
  transaction: IDBTransaction,
  records: readonly GameRecord[],
  onAnswer: () => void,
): Promise<number> {
  const games = transaction.objectStore(GAMES);
  const endedTabs = transaction.objectStore(ENDED_TABS);
  const idsHere = new Set(await resultOf(games.getAllKeys()));
  onAnswer();
  const missing = records.filter(({ id }) => !idsHere.has(id));

  for (let i = 0; i < missing.length; i += GAMES_PER_PART) {
    const requests = missing.slice(i, i + GAMES_PER_PART).map((record) => {
      // The game is not deleted any more. The marks of single tabs stay: a tab that had
      // the game before it was deleted must not overwrite this one.
      endedTabs.delete([record.id, DELETED]);
      // Unlike `put`, `add` can never replace a game.
      return games.add(record);
    });
    // The page can be drawn while this waits.
    await Promise.all(requests.map(resultOf));
    onAnswer();
  }
  return missing.length;
}

/** Sends a change to the device: see saveGame in gameStorage.ts. */
async function sendGame(
  saved: SavedGame,
  isOnScreen: boolean,
): Promise<ChangeResult> {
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
}

/**
 * Stops the work when the database does not answer, so that nothing happens later. Work
 * with many steps calls `startAgain` after each answer, because only silence counts.
 * `stop` is for work that can also become useless: it ends the work at once.
 */
async function withLimit<Result>(
  work: (limit: AbortSignal, startAgain: () => void) => Promise<Result>,
  stop?: AbortSignal,
): Promise<Result> {
  const limit = new AbortController();
  stop?.addEventListener("abort", () => limit.abort());
  const start = () => setTimeout(() => limit.abort(), LONGEST_WAIT_MS);
  let timer = start();
  function startAgain() {
    clearTimeout(timer);
    timer = start();
  }
  try {
    return await work(limit.signal, startAgain);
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

function createRandomId(): string {
  return crypto.getRandomValues(new Uint32Array(4)).join("-");
}
