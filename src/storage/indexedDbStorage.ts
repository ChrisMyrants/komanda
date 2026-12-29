import {
  APP,
  DRAFTS,
  ENDED_TABS,
  GAMES,
  resultOf,
  runTransaction,
} from "./database";
import {
  createRecord,
  fieldsOf,
  readRecord,
  type GameRecord,
  type UnknownRecord,
} from "./gameRecord";
import type { ChangeResult, GameStorage } from "./gameStorage";

/** The key in the store APP with the ID of the open game. */
const OPEN_GAME = "open-game";

/** Different in every tab, and after every reload. */
const tabId = crypto.getRandomValues(new Uint32Array(4)).join("-");

/**
 * Saves the games on the device, in the database of the browser.
 *
 * Two things make this harder than writing a record. A phone can close the page right
 * after a tap, before the browser has answered anything. And a second tab can have the
 * same game open. So every change is sent at once, together with its own check, and
 * the browser refuses it if another tab has taken the game.
 */
export const indexedDbStorage: GameStorage = {
  loadOpenGame() {
    return runTransaction("readwrite", async (transaction) => {
      const gameId: unknown = await resultOf(
        transaction.objectStore(APP).get(OPEN_GAME),
      );
      if (typeof gameId !== "string") return { type: "no-game" };

      await finishDraft(transaction, gameId);
      const record = await getGame(transaction, gameId);
      if (record === undefined) return { type: "no-game" };

      const result = readRecord(record);
      return result.ok
        ? { type: "game", saved: result.saved, revision: result.revision }
        : { type: "unreadable", reason: result.reason };
    });
  },

  async takeGame(saved, revision) {
    // A new game: no other tab can know its ID, so there is nothing to check.
    if (revision === 1) return indexedDbStorage.saveGame(saved, revision);

    // The check has to wait for an answer, and the page may be closed before it comes.
    // So the change goes ahead as a draft, and loadOpenGame finishes what is left.
    const draft = createRecord(saved, revision, tabId);
    runTransaction("readwrite", async (transaction) => {
      transaction.objectStore(DRAFTS).put(draft);
      transaction.commit();
    }).catch(() => {
      // Then the change below fails too, and that is reported.
    });
    return changeGame(saved.game.id, revision - 1, (transaction, stored) => {
      endOtherTab(transaction, stored);
      putGame(transaction, draft);
    });
  },

  async saveGame(saved, revision) {
    const mark = [saved.game.id, tabId];
    try {
      // Nothing here waits for an answer, and commit() says that nothing follows. So
      // all of it reaches the browser at once, before the page can be closed.
      await runTransaction("readwrite", async (transaction) => {
        const endedTabs = transaction.objectStore(ENDED_TABS);
        // `add` fails if the mark is already there, and then the whole transaction
        // is undone. That is the check that the game still belongs to this tab.
        endedTabs.add(true, mark);
        endedTabs.delete(mark);
        putGame(transaction, createRecord(saved, revision, tabId));
        transaction.commit();
      });
      return "done";
    } catch (error) {
      const { name } = error as DOMException;
      if (name === "ConstraintError") return "changed-elsewhere";
      throw error;
    }
  },

  closeGame(gameId, revision) {
    return changeGame(gameId, revision, (transaction) =>
      forgetOpenGame(transaction, gameId),
    );
  },

  deleteGame(gameId, revision) {
    return changeGame(gameId, revision, (transaction, stored) => {
      endOtherTab(transaction, stored);
      transaction.objectStore(GAMES).delete(gameId);
      return forgetOpenGame(transaction, gameId);
    });
  },
};

function getGame(
  transaction: IDBTransaction,
  gameId: string,
): Promise<unknown> {
  return resultOf(transaction.objectStore(GAMES).get(gameId));
}

/** Saves the game and makes it the open one. */
function putGame(transaction: IDBTransaction, record: GameRecord) {
  transaction.objectStore(GAMES).put(record);
  transaction.objectStore(APP).put(record.id, OPEN_GAME);
}

/** Does what takeGame could not do any more, because its page was closed. */
async function finishDraft(transaction: IDBTransaction, gameId: string) {
  const drafts = transaction.objectStore(DRAFTS);
  const draft = (await resultOf(drafts.get(gameId))) as GameRecord | undefined;
  if (!draft || !readRecord(draft).ok) return;

  const stored = fieldsOf(await getGame(transaction, gameId));
  // The same check as in takeGame. After a change elsewhere, that one stays.
  if (stored.revision === draft.revision - 1) {
    endOtherTab(transaction, stored);
    putGame(transaction, draft);
  }
  drafts.delete(gameId);
}

/**
 * Changes a game only if it still has the revision that the caller knows. The check
 * and the change are one transaction, so no other tab can come between them.
 */
function changeGame(
  gameId: string,
  revision: number,
  change: (
    transaction: IDBTransaction,
    stored: UnknownRecord,
  ) => Promise<void> | void,
): Promise<ChangeResult> {
  return runTransaction("readwrite", async (transaction) => {
    const stored = fieldsOf(await getGame(transaction, gameId));
    transaction.objectStore(DRAFTS).delete(gameId);
    if (stored.revision !== revision) return "changed-elsewhere";

    await change(transaction, stored);
    return "done";
  });
}

/** Leaves a mark for the tab that had the game: it must not save it any more. */
function endOtherTab(
  transaction: IDBTransaction,
  { id, savedBy }: UnknownRecord,
) {
  if (typeof id !== "string" || typeof savedBy !== "string") return;
  if (savedBy === tabId) return;
  transaction.objectStore(ENDED_TABS).put(true, [id, savedBy]);
}

/** Another tab may have opened another game in the meantime. That one stays open. */
async function forgetOpenGame(transaction: IDBTransaction, gameId: string) {
  const app = transaction.objectStore(APP);
  const openGameId: unknown = await resultOf(app.get(OPEN_GAME));
  if (openGameId === gameId) app.delete(OPEN_GAME);
}
