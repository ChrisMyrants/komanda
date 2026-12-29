import { useEffect, useRef, useState } from "react";
import type { Game, GameEndEvent } from "../game/game";
import type { SaveProblem } from "../storage/gameSaver";
import { describeEvent } from "./eventWords";
import { HistoryPanel } from "./HistoryPanel";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { Notice } from "./Notice";
import { reloadButton, saveMessages } from "./savingMessages";
import { StandingsList } from "./StandingsList";
import { TapButton } from "./TapButton";

interface ResultScreenProps {
  game: Game;
  end: GameEndEvent;
  saveProblem: SaveProblem | undefined;
  onUndo: () => void;
  onNewGame: () => void;
}

/** Who won, and the place of every player. */
export function ResultScreen({
  game,
  end,
  saveProblem,
  onUndo,
  onNewGame,
}: ResultScreenProps) {
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  // As on the game screen: a screen reader starts reading the new page here.
  useEffect(() => heading.current?.focus(), []);

  function showHistory(isOpen: boolean) {
    setIsHistoryOpen(isOpen);
    ignoreTapsForAMoment();
  }

  return (
    <main className="result">
      <h1 ref={heading} tabIndex={-1}>
        {describeEvent(game, end)}
      </h1>
      {saveProblem && (
        <Notice
          message={saveMessages[saveProblem]}
          button={
            saveProblem === "changed-elsewhere" ? reloadButton : undefined
          }
        />
      )}
      <StandingsList game={game} />

      <div className="line equal panel-bottom">
        <TapButton onTap={onUndo}>Undo</TapButton>
        <TapButton onTap={() => showHistory(true)}>History</TapButton>
        <TapButton className="main-action" onTap={onNewGame}>
          New game
        </TapButton>
      </div>

      {isHistoryOpen && (
        <HistoryPanel game={game} onClose={() => showHistory(false)} />
      )}
    </main>
  );
}
