import { useEffect, useMemo, useRef, useState } from "react";
import { calculateLife } from "../game/calculateLife";
import type { Game, Player } from "../game/game";
import { describeEvent } from "./eventWords";
import { canUndo } from "./gameState";
import { HistoryPanel } from "./HistoryPanel";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { PlayerArea } from "./PlayerArea";
import { Question } from "./Question";
import { playersAboveBar, rowsAroundBar, seatOf } from "./seats";
import { waitingAmount } from "./tapGroups";
import { useGameState } from "./useGameState";
import { useScreenAwake } from "./useScreenAwake";

interface GameScreenProps {
  /** The game as it was started. From here on, useGameState keeps it. */
  startedGame: Game;
  onLeave: () => void;
}

type OpenPanel = "history" | "leave-question";

/** The phone lies flat on the table, and each area faces its player. */
export function GameScreen({ startedGame, onLeave }: GameScreenProps) {
  const { state, changeLife, addAllTaps, undo } = useGameState(startedGame);
  const { game, waitingTaps, undoneEvent } = state;
  const [openPanel, setOpenPanel] = useState<OpenPanel>();
  const heading = useRef<HTMLHeadingElement>(null);
  useScreenAwake();

  // A tap changes only the waiting taps, so the life from the events is
  // calculated again only when an event is added or undone.
  const life = useMemo(() => calculateLife(game), [game]);

  // The button that opened this page is gone. Without this, a screen reader
  // would not notice the new page.
  useEffect(() => heading.current?.focus(), []);

  function changePanel(panel: OpenPanel | undefined) {
    setOpenPanel(panel);
    ignoreTapsForAMoment();
  }

  function openHistory() {
    addAllTaps();
    changePanel("history");
  }

  const { players } = game;
  const { above, below } = rowsAroundBar(players.length);

  function renderArea(player: Player) {
    const index = players.indexOf(player);
    const waiting = waitingAmount(waitingTaps, player.id);
    return (
      <PlayerArea
        key={player.id}
        player={player}
        number={index + 1}
        seat={seatOf(index, players.length)}
        goesFirst={player.id === game.firstPlayerId}
        life={(life.get(player.id) ?? 0) + waiting}
        waiting={waiting}
        onChangeLife={(amount) => changeLife(player.id, amount)}
      />
    );
  }

  return (
    <main
      className="table"
      style={{
        gridTemplateRows: `repeat(${above}, var(--area-row)) auto repeat(${below}, var(--area-row))`,
      }}
    >
      <h1 ref={heading} tabIndex={-1} className="only-for-screen-readers">
        Game
      </h1>

      {players.slice(0, playersAboveBar(players.length)).map(renderArea)}

      <div className="bar">
        <div className="line equal">
          <button type="button" disabled={!canUndo(state)} onClick={undo}>
            Undo
          </button>
          <button type="button" onClick={openHistory}>
            History
          </button>
          <button type="button" onClick={() => changePanel("leave-question")}>
            Leave
          </button>
        </div>
        <p role="status" className="undone">
          {/* The key makes a new text of every undo, so that a screen reader
              also reads the second of two equal ones. */}
          {undoneEvent && (
            <span key={undoneEvent.id}>
              Undone: {describeEvent(game, undoneEvent)}
            </span>
          )}
        </p>
      </div>

      {players.slice(playersAboveBar(players.length)).map(renderArea)}

      {openPanel === "history" && (
        <HistoryPanel game={game} onClose={() => changePanel(undefined)} />
      )}
      {openPanel === "leave-question" && (
        <Question
          question="Leave this game?"
          explanation="The game is not saved yet, so it will be lost."
          yes="Yes, leave"
          no="No, keep playing"
          onYes={onLeave}
          onNo={() => changePanel(undefined)}
        />
      )}
    </main>
  );
}
