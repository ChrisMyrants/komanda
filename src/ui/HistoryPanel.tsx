import { useId } from "react";
import type { Game } from "../game/game";
import { HistoryList } from "./HistoryList";
import { ModalDialog } from "./ModalDialog";
import { TapButton } from "./TapButton";

interface HistoryPanelProps {
  game: Game;
  onClose: () => void;
}

/** The history over the page. It is calculated only while the panel is open. */
export function HistoryPanel({ game, onClose }: HistoryPanelProps) {
  const titleId = useId();

  return (
    <ModalDialog titleId={titleId} className="panel" onClose={onClose}>
      <div className="line panel-top">
        <h2 id={titleId}>History</h2>
        <TapButton onTap={onClose}>Close</TapButton>
      </div>
      <HistoryList game={game} />
    </ModalDialog>
  );
}
