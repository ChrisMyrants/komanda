import { useEffect, useState } from "react";
import type { GameStorage, PastGame } from "../storage/gameStorage";

export interface PastGamesList {
  /** While loading, the newest games can already be there. */
  readonly status: "loading" | "failed" | "loaded";
  readonly games: readonly PastGame[];
}

const NOTHING_YET: PastGamesList = { status: "loading", games: [] };

/** Loads all saved games when the page opens, and again after `reload`. */
export function usePastGames(storage: GameStorage) {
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
          setList({ status: "loading", games });
        }
        if (isCurrent) setList({ status: "loaded", games });
      } catch {
        if (isCurrent) setList({ status: "failed", games: [] });
      }
    }

    void load();
    return () => {
      isCurrent = false;
    };
  }, [storage, attempt]);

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
