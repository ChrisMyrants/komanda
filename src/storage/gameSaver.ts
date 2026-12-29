import type { GameStorage, SavedGame, StoredGame } from "./gameStorage";

/**
 * Why the game on the screen is not the game on the device. "failed" can go away with
 * the next change. After "changed-elsewhere" nothing is saved any more.
 */
export type SaveProblem = "failed" | "changed-elsewhere";

export type GameSaver = ReturnType<typeof createGameSaver>;

/**
 * Saves one game after every change, for as long as it is on the screen.
 *
 * It writes one thing at a time, so an older state can never arrive after a newer
 * one. What changes during a write waits for the next one, and only the latest
 * state is written, because it has everything.
 */
export function createGameSaver(
  storage: GameStorage,
  start: StoredGame,
  /** Called after every write, with undefined when it worked. */
  onResult: (problem: SaveProblem | undefined) => void,
) {
  const gameId = start.saved.game.id;
  let { revision } = start;
  /** The last state that was given to save, as text, to notice a real change. */
  let latest = revision > 0 ? JSON.stringify(start.saved) : undefined;
  /** What is not written yet. */
  let waiting: SavedGame | undefined;
  let isChangedElsewhere = false;
  /** Ends when everything that was asked so far is done. It never fails. */
  let lastTurn: Promise<unknown> = Promise.resolve();

  function inTurn<Result>(work: () => Promise<Result>): Promise<Result> {
    const turn = lastTurn.then(work);
    lastTurn = turn.catch(() => {});
    return turn;
  }

  async function writeWaiting() {
    // Nothing is left when an earlier turn has already written the latest state.
    if (!waiting || isChangedElsewhere) return;
    const saved = waiting;
    waiting = undefined;
    try {
      const result = await storage.saveGame(saved, revision);
      if (result === "done") revision += 1;
      else isChangedElsewhere = true;
      onResult(result === "done" ? undefined : result);
    } catch {
      // Tried again at the next change, with the newer state if there is one.
      waiting ??= saved;
      latest = undefined;
      onResult("failed");
    }
  }

  return {
    /**
     * Does nothing when the state is the one it already has. So opening a game does
     * not write it, which another tab would take for a change.
     */
    save(saved: SavedGame) {
      const text = JSON.stringify(saved);
      if (text === latest) return;
      latest = text;
      waiting = saved;
      void inTurn(writeWaiting);
    },

    /** The game stays saved, but the app does not go back to it. */
    async close() {
      await inTurn(writeWaiting);
      // If this fails, the app only opens this game again.
      await inTurn(() => storage.closeGame(gameId, revision)).catch(() => {});
    },

    /** Deletes the game, and says why if that did not work. */
    delete(): Promise<SaveProblem | undefined> {
      return inTurn(async () => {
        waiting = undefined;
        // It was never saved, so there is nothing to delete.
        if (revision === 0) return undefined;
        try {
          const result = await storage.deleteGame(gameId, revision);
          return result === "done" ? undefined : result;
        } catch {
          return "failed";
        }
      });
    },
  };
}
