import { APP, GAMES, resultOf, runTransaction } from "./database";
import { createRecord, readRecord, revisionOf } from "./gameRecord";
import type { ChangeResult, GameStorage } from "./gameStorage";

/** The key in the store APP with the ID of the open game. */
const OPEN_GAME = "open-game";

/** Saves the games on the device, in the database of the browser. */
export const indexedDbStorage: GameStorage = {
  loadOpenGame() {
    return runTransaction("readonly", async (transaction) => {
      const gameId: unknown = await resultOf(
        transaction.objectStore(APP).get(OPEN_GAME),
      );
      if (typeof gameId !== "string") return { type: "no-game" };

      const record: unknown = await resultOf(
        transaction.objectStore(GAMES).get(gameId),
      );
      if (record === undefined) return { type: "no-game" };

      const result = readRecord(record);
      return result.ok
        ? { type: "game", saved: result.saved, revision: result.revision }
        : { type: "unreadable", reason: result.reason };
    });
  },

  saveGame(saved, revision) {
    return changeGame(saved.game.id, revision, async (games, app) => {
      await resultOf(games.put(createRecord(saved, revision + 1)));
      await resultOf(app.put(saved.game.id, OPEN_GAME));
    });
  },

  closeGame(gameId, revision) {
    return changeGame(gameId, revision, (_games, app) =>
      forgetOpenGame(app, gameId),
    );
  },

  deleteGame(gameId, revision) {
    return changeGame(gameId, revision, async (games, app) => {
      await resultOf(games.delete(gameId));
      await forgetOpenGame(app, gameId);
    });
  },
};

/**
 * Changes a game only if it still has the revision that the caller knows. The check
 * and the change are one transaction, so no other tab can come between them.
 */
function changeGame(
  gameId: string,
  revision: number,
  change: (games: IDBObjectStore, app: IDBObjectStore) => Promise<void>,
): Promise<ChangeResult> {
  return runTransaction("readwrite", async (transaction) => {
    const games = transaction.objectStore(GAMES);
    const record: unknown = await resultOf(games.get(gameId));
    if (revisionOf(record) !== revision) return "changed-elsewhere";

    await change(games, transaction.objectStore(APP));
    return "done";
  });
}

/** Another tab may have opened another game in the meantime. That one stays open. */
async function forgetOpenGame(app: IDBObjectStore, gameId: string) {
  const openGameId: unknown = await resultOf(app.get(OPEN_GAME));
  if (openGameId === gameId) await resultOf(app.delete(OPEN_GAME));
}
