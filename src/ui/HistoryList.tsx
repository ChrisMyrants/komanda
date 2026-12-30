import { useMemo } from "react";
import { calculateHistory } from "../game/calculateHistory";
import type { Game, GameEvent } from "../game/game";
import { describeEntry } from "./eventWords";

/** Everything that happened in a game, newest first. */
export function HistoryList({ game }: { game: Game }) {
  // Remembered, because a long history takes a moment to calculate.
  const newestFirst = useMemo(
    () => calculateHistory(game).toReversed(),
    [game],
  );

  /** The colour of the player, or a neutral one for a draw. */
  function colorOf(event: GameEvent): string {
    if (event.type === "game-end" && event.result === "draw") {
      return "color-none";
    }
    const playerId =
      event.type === "game-end" ? event.winnerId : event.playerId;
    return `color-${game.players.findIndex(({ id }) => id === playerId) + 1}`;
  }

  if (newestFirst.length === 0) return <p>Nothing has happened yet.</p>;
  return (
    <ul>
      {newestFirst.map((entry) => (
        <li key={entry.event.id} className={colorOf(entry.event)}>
          {describeEntry(game, entry)}
        </li>
      ))}
    </ul>
  );
}
