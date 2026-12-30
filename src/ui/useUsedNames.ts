import { useEffect, useState } from "react";
import type { Game } from "../game/game";
import {
  collectUsedNames,
  NO_USED_NAMES,
  type UsedNames,
} from "../game/suggestNames";
import type { GameStorage } from "../storage/gameStorage";

/**
 * The names in all saved games, for the suggestions. They are loaded when the setup screen
 * opens, and again when `gamesVersion` changes, because then a game was saved, deleted or
 * added in the meantime. Until then, and when loading fails, there are no names: the
 * screen works without them, so it says nothing about it.
 */
export function useUsedNames(
  storage: GameStorage,
  gamesVersion: number,
): UsedNames {
  const [names, setNames] = useState(NO_USED_NAMES);

  useEffect(() => {
    let isCurrent = true;

    async function load() {
      const games: Game[] = [];
      try {
        for await (const part of storage.loadPastGames()) {
          // People have left the screen, so the rest is not needed.
          if (!isCurrent) return;
          for (const past of part) {
            if (past.type === "game") games.push(past.game);
          }
        }
        // All at once, so that the suggestions do not change again and again.
        if (isCurrent) setNames(collectUsedNames(games));
      } catch {
        if (isCurrent) setNames(NO_USED_NAMES);
      }
    }

    void load();
    return () => {
      isCurrent = false;
    };
  }, [storage, gamesVersion]);

  return names;
}
