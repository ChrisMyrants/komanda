import { useLayoutEffect, useState } from "react";
import {
  collectUsedNames,
  NO_USED_NAMES,
  type UsedNames,
} from "../game/suggestNames";
import type { GameStorage } from "../storage/gameStorage";

/**
 * The names in all saved games, for the suggestions. They are loaded when the setup screen
 * opens, and again when `gamesVersion` changes, because then the saved games did too.
 * While it is undefined, it is too early to load them. Until they are there, and when
 * loading fails, there are no names: the screen works without them, so it says nothing
 * about it.
 */
export function useUsedNames(
  storage: GameStorage,
  gamesVersion: number | undefined,
): UsedNames {
  const [names, setNames] = useState(NO_USED_NAMES);

  // A layout effect, because React always cleans it up before the game screen sends its
  // first save, in a layout effect too. A save that is sent earlier would have to wait.
  useLayoutEffect(() => {
    if (gamesVersion === undefined) return;
    const search = new AbortController();

    async function load() {
      try {
        const games = await storage.loadGamesForNames(search.signal);
        if (!search.signal.aborted) setNames(collectUsedNames(games));
      } catch {
        // When the search was stopped, nobody waits for its names any more.
        if (!search.signal.aborted) setNames(NO_USED_NAMES);
      }
    }

    void load();
    return () => search.abort();
  }, [storage, gamesVersion]);

  return names;
}
