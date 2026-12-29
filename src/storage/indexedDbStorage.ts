import {
  APP,
  ENDED_TABS,
  GAMES,
  LONGEST_WAIT_MS,
  resultOf,
  runTransaction,
} from "./database";
import { createRecord, fieldsOf, readRecord } from "./gameRecord";
import type { ChangeResult, GameStorage, OpenedGame } from "./gameStorage";

/** The key in the store APP with the ID of the open game. */
const OPEN_GAME = "open-game";

/** Different in every tab, and after every reload. */
const tabId = crypto.getRandomValues(new Uint32Array(4)).join("-");

/**
 * The game that this tab could load but not take, with its record as text. As long as
 * the record is still the same, no other tab has taken or changed the game.
 */
let notTaken: { gameId: string; record: string } | undefined;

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
  async loadOpenGame() {
    const limit = new AbortController();
    const timer = setTimeout(() => limit.abort(), LONGEST_WAIT_MS);
    try {
      return await runTransaction("readwrite", readOpenGame, limit.signal);
    } catch {
      limit.signal.throwIfAborted();
      // A full device cannot write that this tab has the game, but it can still read.
      return await runTransaction("readonly", readOpenGame, limit.signal);
    } finally {
      clearTimeout(timer);
    }
  },

  async saveGame(saved, isOnScreen) {
    const gameId = saved.game.id;
    function put(transaction: IDBTransaction) {
      transaction.objectStore(GAMES).put(createRecord(saved, tabId));
      if (isOnScreen) transaction.objectStore(APP).put(gameId, OPEN_GAME);
    }

    if (notTaken?.gameId === gameId) {
      const result = await changeGame(gameId, put);
      if (result === "done") notTaken = undefined;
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
      if (name === "ConstraintError") return "opened-elsewhere";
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
};

/** Reads the open game, and takes it for this tab if the transaction may write. */
async function readOpenGame(transaction: IDBTransaction): Promise<OpenedGame> {
  const gameId: unknown = await resultOf(
    transaction.objectStore(APP).get(OPEN_GAME),
  );
  if (typeof gameId !== "string") return { type: "no-game" };
  const record = await getGame(transaction, gameId);
  if (record === undefined) return { type: "no-game" };

  const result = readRecord(record);
  // Not taken either: a record that this app cannot read must stay as it is.
  if (!result.ok) return { type: "unreadable", reason: result.reason };

  const { saved } = result;
  if (transaction.mode === "readonly") {
    notTaken = { gameId, record: JSON.stringify(record) };
    return { type: "game", saved, status: "not-taken" };
  }
  endOtherTab(transaction, gameId, record);
  transaction.objectStore(GAMES).put({ ...fieldsOf(record), savedBy: tabId });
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
 * come between them. A game that is gone, because someone cleared the data of the
 * browser, belongs to nobody else.
 */
function changeGame(
  gameId: string,
  change: (transaction: IDBTransaction) => Promise<void> | void,
): Promise<ChangeResult> {
  return runTransaction("readwrite", async (transaction) => {
    const record = await getGame(transaction, gameId);
    if (record !== undefined) {
      const isSame =
        notTaken?.gameId === gameId &&
        notTaken.record === JSON.stringify(record);
      if (fieldsOf(record).savedBy !== tabId && !isSame) {
        return "opened-elsewhere";
      }
      endOtherTab(transaction, gameId, record);
    }
    await change(transaction);
    return "done";
  });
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
