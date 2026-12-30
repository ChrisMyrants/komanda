import { useLayoutEffect, useState } from "react";
import {
  collectUsedNames,
  NO_USED_NAMES,
  type UsedNames,
} from "../game/suggestNames";
import type { GameStorage } from "../storage/gameStorage";

/**
 * The names in all saved games, for the suggestions. They are loaded when the setup screen
 * opens, and again when `gamesVersion` changes, because then a game was added in the
 * meantime. Without a `gamesVersion` it is too early to load them. Until then, and when loading fails, there are no names: the
 * screen works without them, so it says nothing about it.
 */
export function useUsedNames(
  storage: GameStorage,
  gamesVersion: number | undefined,
): UsedNames {
  const [names, setNames] = useState(NO_USED_NAMES);

  // A layout effect, because React cleans it up before the game screen sends its first
  // save. With useEffect the search would stop only after that, and the save would wait.
  useLayoutEffect(() => {
    if (gamesVersion === undefined) return;
    const search = new AbortController();

    async function load() {
      try {
        const games = await storage.loadGamesForNames(search.signal);
        if (!search.signal.aborted) setNames(collectUsedNames(games));
      } catch {
        // Stopped, because people have left the screen or a newer search has started.
        if (!search.signal.aborted) setNames(NO_USED_NAMES);
      }
    }

    void load();
    return () => search.abort();
  }, [storage, gamesVersion]);

  return names;
}
