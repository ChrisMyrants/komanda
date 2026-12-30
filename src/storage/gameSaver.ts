import { LONGEST_WAIT_MS } from "./database";
import type {
  ChangeResult,
  GameStorage,
  SavedGame,
  StoredGame,
} from "./gameStorage";

/**
 * Why the game on the screen is not the game on the device. "failed" can go away with
 * the next change. After the others, which come from another tab, nothing is saved any
 * more.
 */
export type SaveProblem = "failed" | Exclude<ChangeResult, "done">;

export type GameSaver = ReturnType<typeof createGameSaver>;

/** A last chance for an answer: see tellIfSlow. */
const LAST_CHANCE_MS = 500;

/**
 * Saves one game after every change, for as long as it is on the screen.
 *
 * Every change is sent at once, without waiting for the one before. The storage writes
 * in the order in which it was asked, so an older state never arrives after a newer one.
 *
 * An answer that takes too long is reported like a failure, but nothing is stopped: a
 * late save still stores the right state, and then the problem goes away.
 */
export function createGameSaver(
  storage: GameStorage,
  { saved: start, status }: StoredGame,
  /** Called with undefined when the newest state is saved, and only then. */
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

  function report(problem: SaveProblem | undefined) {
    // What another tab did stays: nothing that comes later can change it.
    if (!isLost) onResult(problem);
  }

  async function send(saved: SavedGame, isOnScreen: boolean): Promise<void> {
    unsaved = saved;
    try {
      const result = await tellIfSlow(
        storage.saveGame(saved, isOnScreen),
        () => {
          if (unsaved) report("failed");
        },
      );
      if (result !== "done") {
        report(result);
        isLost = true;
        return;
      }
      isOnDevice = true;
      // After an older state, the newest one may still be missing.
      if (unsaved !== saved) return;
      unsaved = undefined;
      report(undefined);
    } catch {
      // A newer state was saved in the meantime.
      if (!unsaved) return;
      // The next change tries again, also if it leads to the same state.
      latest = undefined;
      report("failed");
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

    /**
     * The game stays saved, but the app does not go back to it. From now on `onLeft`
     * is called instead of `onResult`, because the game is not on the screen any more.
     */
    async close(onLeft: typeof onResult): Promise<void> {
      onResult = onLeft;
      await answers;
      // One more try, if the last change could not be saved. The next game may already
      // be on the screen.
      if (unsaved && !isLost) await send(unsaved, false);
      try {
        await tellIfSlow(storage.closeGame(gameId), () => report("failed"));
        if (!unsaved) report(undefined);
      } catch {
        // The app only opens this game again.
      }
    },

    /**
     * Deletes the game, and says why if that did not work. Calls `onSlow` when there is
     * no answer yet. The game may still be deleted after that.
     */
    delete(onSlow: () => void): Promise<SaveProblem | undefined> {
      return tellIfSlow(deleteGame(), onSlow);
    },
  };

  async function deleteGame(): Promise<SaveProblem | undefined> {
    await answers;
    // It was never saved, so there is nothing to delete.
    if (!isOnDevice) return undefined;
    try {
      const result = await storage.deleteGame(gameId);
      return result === "done" ? undefined : result;
    } catch {
      return "failed";
    }
  }
}

/**
 * Gives back the same answer, and calls `onSlow` once if it takes too long.
 *
 * On a phone that was locked, the timer and the answer can both be late, and the timer
 * can come first. So after the long wait there is a short one, in which an answer that
 * is already there arrives.
 */
async function tellIfSlow<Answer>(
  answer: Promise<Answer>,
  onSlow: () => void,
): Promise<Answer> {
  let timer = setTimeout(() => {
    timer = setTimeout(onSlow, LAST_CHANCE_MS);
  }, LONGEST_WAIT_MS - LAST_CHANCE_MS);
  try {
    return await answer;
  } finally {
    clearTimeout(timer);
  }
}
