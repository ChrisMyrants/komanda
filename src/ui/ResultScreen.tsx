import { useEffect, useRef, useState } from "react";
import type { Game, GameEndEvent } from "../game/game";
import { describeEvent } from "./eventWords";
import { HistoryPanel } from "./HistoryPanel";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { Question } from "./Question";
import { StandingsList } from "./StandingsList";
import { TapButton } from "./TapButton";

interface ResultScreenProps {
  game: Game;
  end: GameEndEvent;
  onUndo: () => void;
  onNewGame: () => void;
}

/** Who won, and the place of every player. */
export function ResultScreen({
  game,
  end,
  onUndo,
  onNewGame,
}: ResultScreenProps) {
  const [openPanel, setOpenPanel] = useState<"history" | "new-game-question">();
  const heading = useRef<HTMLHeadingElement>(null);

  // As on the game screen: a screen reader starts reading the new page here.
  useEffect(() => heading.current?.focus(), []);

  function changePanel(panel: typeof openPanel) {
    setOpenPanel(panel);
    ignoreTapsForAMoment();
  }

  return (
    <main className="result">
      <h1 ref={heading} tabIndex={-1}>
        {describeEvent(game, end)}
      </h1>
      <StandingsList game={game} />

      <div className="line equal panel-bottom">
        <TapButton onTap={onUndo}>Undo</TapButton>
        <TapButton onTap={() => changePanel("history")}>History</TapButton>
        <TapButton
          className="main-action"
          onTap={() => changePanel("new-game-question")}
        >
          New game
        </TapButton>
      </div>

      {openPanel === "history" && (
        <HistoryPanel game={game} onClose={() => changePanel(undefined)} />
      )}
      {openPanel === "new-game-question" && (
        <Question
          question="Start a new game?"
          explanation="The result is not saved yet, so it will be lost."
          yes="Yes, new game"
          no="No, go back"
          onYes={onNewGame}
          onNo={() => changePanel(undefined)}
        />
      )}
    </main>
  );
}
