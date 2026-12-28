import { useId } from "react";
import { calculateHistory } from "../game/calculateHistory";
import type { Game, GameEvent } from "../game/game";
import { describeEntry } from "./eventWords";
import { ModalDialog } from "./ModalDialog";
import { TapButton } from "./TapButton";

interface HistoryPanelProps {
  game: Game;
  onClose: () => void;
}

/**
 * Everything that happened, newest first. The history is calculated here, so
 * this work is done only while the panel is open.
 */
export function HistoryPanel({ game, onClose }: HistoryPanelProps) {
  const titleId = useId();
  const newestFirst = calculateHistory(game).toReversed();

  /** The colour of the player, or a neutral one for a draw. */
  function colorOf(event: GameEvent): string {
    if (event.type === "game-end" && event.result === "draw") {
      return "color-none";
    }
    const playerId =
      event.type === "game-end" ? event.winnerId : event.playerId;
    return `color-${game.players.findIndex(({ id }) => id === playerId) + 1}`;
  }

  return (
    <ModalDialog titleId={titleId} className="history" onClose={onClose}>
      <div className="line history-top">
        <h2 id={titleId}>History</h2>
        <TapButton onTap={onClose}>Close</TapButton>
      </div>
      {newestFirst.length === 0 && <p>Nothing has happened yet.</p>}
      <ul>
        {newestFirst.map((entry) => (
          <li key={entry.event.id} className={colorOf(entry.event)}>
            {describeEntry(game, entry)}
          </li>
        ))}
      </ul>
    </ModalDialog>
  );
}
