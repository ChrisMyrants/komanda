import type { GameStorage, SavedGame, StoredGame } from "./gameStorage";

/**
 * Why the game on the screen is not the game on the device. "failed" can go away with
 * the next change. After "opened-elsewhere" nothing is saved any more.
 */
export type SaveProblem = "failed" | "opened-elsewhere";

export type GameSaver = ReturnType<typeof createGameSaver>;

/**
 * Saves one game after every change, for as long as it is on the screen.
 *
 * Every change is sent at once, without waiting for the one before. The storage writes
 * in the order in which it was asked, so an older state never arrives after a newer one.
 */
export function createGameSaver(
  storage: GameStorage,
  { saved: start, status }: StoredGame,
  /** Called after every write, with undefined when it worked. */
  onResult: (problem: SaveProblem | undefined) => void,
) {
  const gameId = start.game.id;
  let isOnDevice = status !== "new";
  /** The last state that was given to save, as text, to notice a real change. */
  let latest = isOnDevice ? JSON.stringify(start) : undefined;
  /** The newest state, until it is saved. */
  let unsaved: SavedGame | undefined;
  let isLost = false;
  /** Ends when everything that was sent so far has an answer. It never fails. */
  let answers: Promise<unknown> = Promise.resolve();

  async function send(saved: SavedGame, isOnScreen: boolean): Promise<void> {
    unsaved = saved;
    try {
      const result = await storage.saveGame(saved, isOnScreen);
      if (result === "done") {
        isOnDevice = true;
        if (unsaved === saved) unsaved = undefined;
        onResult(undefined);
      } else {
        isLost = true;
        onResult(result);
      }
    } catch {
      // The next change tries again, also if it leads to the same state.
      latest = undefined;
      onResult("failed");
    }
  }

  return {
    /** Does nothing when the state is the one it already has. */
    save(saved: SavedGame) {
      const text = JSON.stringify(saved);
      if (isLost || text === latest) return;
      latest = text;
      answers = Promise.all([answers, send(saved, true)]);
    },

    /** The game stays saved, but the app does not go back to it. */
    async close(): Promise<void> {
      await answers;
      // One more try, if the last change could not be saved. The next game may already
      // be on the screen.
      if (unsaved && !isLost) await send(unsaved, false);
      try {
        await storage.closeGame(gameId);
      } catch {
        // The app only opens this game again.
      }
    },

    /** Deletes the game, and says why if that did not work. */
    async delete(): Promise<SaveProblem | undefined> {
      await answers;
      // It was never saved, so there is nothing to delete.
      if (!isOnDevice) return undefined;
      try {
        const result = await storage.deleteGame(gameId);
        return result === "done" ? undefined : result;
      } catch {
        return "failed";
      }
    },
  };
}
