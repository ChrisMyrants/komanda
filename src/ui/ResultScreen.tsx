import { useEffect, useRef, useState } from "react";
import type { Game, GameEndEvent } from "../game/game";
import type { SaveProblem } from "../storage/gameSaver";
import { describeEvent } from "./eventWords";
import { HistoryPanel } from "./HistoryPanel";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { NoteField } from "./NoteField";
import { Notice } from "./Notice";
import { reloadButton, saveMessages } from "./savingMessages";
import { StandingsList } from "./StandingsList";
import { TapButton } from "./TapButton";

interface ResultScreenProps {
  game: Game;
  end: GameEndEvent;
  note: string;
  saveProblem: SaveProblem | undefined;
  onNoteChange: (note: string) => void;
  onUndo: () => void;
  onNewGame: () => void;
}

/** Who won, the place of every player, and room for a note. */
export function ResultScreen({
  game,
  end,
  note,
  saveProblem,
  onNoteChange,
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
      <StandingsList game={game} />
      <NoteField note={note} onChange={onNoteChange} />

      {/* The message about saving is here because people who write a note have scrolled
          down, and would not see it at the top. */}
      <div className="panel-bottom">
        {saveProblem && (
          <Notice
            message={saveMessages[saveProblem]}
            button={saveProblem === "failed" ? undefined : reloadButton}
          />
        )}
        <div className="line equal">
          <TapButton onTap={onUndo}>Undo</TapButton>
          <TapButton onTap={() => showHistory(true)}>History</TapButton>
          <TapButton className="main-action" onTap={onNewGame}>
            New game
          </TapButton>
        </div>
      </div>

      {isHistoryOpen && (
        <HistoryPanel game={game} onClose={() => showHistory(false)} />
      )}
    </main>
  );
}
