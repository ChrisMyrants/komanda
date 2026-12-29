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
 * The first change takes the game for this tab, and what changes meanwhile waits for
 * the answer. After that, every change is sent at once. The storage writes in the
 * order in which it was asked, so an older state never arrives after a newer one.
 */
export function createGameSaver(
  storage: GameStorage,
  start: StoredGame,
  /** Called after every write, with undefined when it worked. */
  onResult: (problem: SaveProblem | undefined) => void,
) {
  const gameId = start.saved.game.id;
  /** The last state that was given to save, as text, to notice a real change. */
  let latest = start.revision > 0 ? JSON.stringify(start.saved) : undefined;
  /** What is not sent yet, or could not be saved. */
  let waiting: SavedGame | undefined;
  /** The revision on the device, and the last one that was sent. */
  let savedRevision = start.revision;
  let sentRevision = start.revision;
  let step: "not-taken" | "taking" | "taken" | "lost" = "not-taken";
  /** Ends when everything that was sent so far has an answer. It never fails. */
  let answers: Promise<unknown> = Promise.resolve();

  async function send(): Promise<void> {
    if (!waiting || step === "taking" || step === "lost") return;
    const saved = waiting;
    waiting = undefined;
    sentRevision += 1;
    const revision = sentRevision;
    const isTaken = step === "taken";
    if (!isTaken) step = "taking";

    try {
      const result = isTaken
        ? await storage.saveGame(saved, revision)
        : await storage.takeGame(saved, revision);
      if (result === "done") savedRevision = revision;
      step = result === "done" ? "taken" : "lost";
      onResult(result === "done" ? undefined : result);
    } catch {
      // The next change tries again. It has everything, so an older state is only
      // kept while there is no newer one.
      if (sentRevision === revision) waiting ??= saved;
      latest = undefined;
      if (!isTaken) {
        step = "not-taken";
        sentRevision = savedRevision;
      }
      onResult("failed");
      return;
    }
    // What has changed while the game was being taken.
    await send();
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
      answers = Promise.all([answers, send()]);
    },

    /** The game stays saved, but the app does not go back to it. */
    async close(): Promise<void> {
      await answers;
      // One more try, if the last change could not be saved.
      await send();
      try {
        await storage.closeGame(gameId, savedRevision);
      } catch {
        // The app only opens this game again.
      }
    },

    /** Deletes the game, and says why if that did not work. */
    async delete(): Promise<SaveProblem | undefined> {
      await answers;
      // It was never saved, so there is nothing to delete.
      if (savedRevision === 0) return undefined;
      try {
        const result = await storage.deleteGame(gameId, savedRevision);
        return result === "done" ? undefined : result;
      } catch {
        return "failed";
      }
    },
  };
}
