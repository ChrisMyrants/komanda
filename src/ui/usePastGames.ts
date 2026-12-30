import { useEffect, useState } from "react";
import type { GameStorage, PastGame } from "../storage/gameStorage";

export interface PastGamesList {
  /** While loading, the newest games can already be there. */
  readonly status: "loading" | "failed" | "loaded";
  readonly games: readonly PastGame[];
}

const NOTHING_YET: PastGamesList = { status: "loading", games: [] };

/**
 * Loads all saved games when the page opens, and again after `reload`. It also loads them
 * again when `loadCount` changes, which happens after games came from a file.
 */
export function usePastGames(storage: GameStorage, loadCount: number) {
  const [list, setList] = useState(NOTHING_YET);
  /** A new number makes the effect run again. */
  const [attempt, setAttempt] = useState(1);

  useEffect(() => {
    let isCurrent = true;

    async function load() {
      let games: readonly PastGame[] = [];
      try {
        for await (const part of storage.loadPastGames()) {
          // People have left the page, so the rest is not needed.
          if (!isCurrent) return;
          games = [...games, ...part];
          setList((list) => ({
            status: "loading",
            // The rest of the list stays until its turn comes, so that nothing jumps.
            games: [...games, ...withoutGames(list.games, games)],
          }));
        }
        if (isCurrent) setList({ status: "loaded", games });
      } catch {
        if (isCurrent) setList(({ games }) => ({ status: "failed", games }));
      }
    }

    void load();
    return () => {
      isCurrent = false;
    };
  }, [storage, attempt, loadCount]);

  return {
    ...list,
    reload() {
      setList(NOTHING_YET);
      setAttempt((attempt) => attempt + 1);
    },
    /** After the game was deleted from the storage. */
    remove(gameId: string) {
      setList((list) => ({
        ...list,
        games: list.games.filter(({ id }) => id !== gameId),
      }));
    },
  };
}

function withoutGames(
  games: readonly PastGame[],
  unwanted: readonly PastGame[],
): readonly PastGame[] {
  const ids = new Set(unwanted.map(({ id }) => id));
  return games.filter(({ id }) => !ids.has(id));
}
