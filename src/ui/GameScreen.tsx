import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { calculateTotals } from "../game/calculateTotals";
import type { Game, Player } from "../game/game";
import { describeOut } from "./eventWords";
import { addAllTaps, canUndo, type OutEvent } from "./gameState";
import { HistoryPanel } from "./HistoryPanel";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { LastChange } from "./LastChange";
import { findOutQuestion } from "./putAside";
import { OutQuestion } from "./OutQuestion";
import { PlayerArea } from "./PlayerArea";
import { PlayerPanel } from "./PlayerPanel";
import { Question } from "./Question";
import { playersAboveBar, rowsAroundBar, seatOf } from "./seats";
import { TapButton } from "./TapButton";
import { waitingAmount } from "./tapGroups";
import { useGameState } from "./useGameState";
import { useScreenAwake } from "./useScreenAwake";

interface GameScreenProps {
  /** The game as it was started. From here on, useGameState keeps it. */
  startedGame: Game;
  onLeave: () => void;
}

type OpenPanel =
  | { type: "history" }
  | { type: "leave-question" }
  /** Commander damage and poison of this player. */
  | { type: "player"; player: Player };

/** The phone lies flat on the table, and each area faces its player. */
export function GameScreen({ startedGame, onLeave }: GameScreenProps) {
  const actions = useGameState(startedGame);
  const { state } = actions;
  const { game, waitingTaps, putAside } = state;
  const [openPanel, setOpenPanel] = useState<OpenPanel>();
  const heading = useRef<HTMLHeadingElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  useScreenAwake();

  // What people see counts the waiting taps. So these are the totals of the game
  // as it would be if all of them were added now.
  const totals = useMemo(
    () => calculateTotals(addAllTaps(state).game),
    [state],
  );
  // The question looks at the game itself: a waiting tap can still be a mistake.
  const suggestion = useMemo(
    () => findOutQuestion(game, putAside),
    [game, putAside],
  );
  const outQuestion = openPanel ? undefined : suggestion;

  // The button that opened this page is gone. Without this, a screen reader
  // would not notice the new page.
  useEffect(() => heading.current?.focus(), []);

  // A closed dialog gives the focus back to the button it came from. That one is
  // disabled when its player has just gone out, so the focus would be lost.
  const isCovered = openPanel !== undefined || outQuestion !== undefined;
  useLayoutEffect(() => {
    const focused = document.activeElement;
    const isLost = focused === document.body || focused?.matches(":disabled");
    if (!isCovered && isLost) {
      undoButton.current?.focus({ preventScroll: true });
    }
  }, [isCovered]);

  function changePanel(panel: OpenPanel | undefined) {
    setOpenPanel(panel);
    ignoreTapsForAMoment();
  }

  function openHistory() {
    actions.addAllTaps();
    changePanel({ type: "history" });
  }

  function closePlayerPanel() {
    actions.addAllTaps();
    changePanel(undefined);
  }

  function goOutFromPanel(player: Player, type: OutEvent["type"]) {
    actions.goOut(player.id, type);
    changePanel(undefined);
  }

  const { players } = game;
  const { above, below } = rowsAroundBar(players.length);

  function renderArea(player: Player) {
    const index = players.indexOf(player);
    return (
      <PlayerArea
        key={player.id}
        player={player}
        number={index + 1}
        seat={seatOf(index, players.length)}
        goesFirst={player.id === game.firstPlayerId}
        totals={totals}
        waiting={waitingAmount(waitingTaps, player.id)}
        outWord={describeOut(game, player.id)}
        onChangeLife={(amount) => actions.changeLife(player.id, amount)}
        onOpenPanel={() => changePanel({ type: "player", player })}
      />
    );
  }

  function renderPanel(panel: OpenPanel) {
    switch (panel.type) {
      case "history":
        return (
          <HistoryPanel game={game} onClose={() => changePanel(undefined)} />
        );
      case "leave-question":
        return (
          <Question
            question="Leave this game?"
            explanation="The game is not saved yet, so it will be lost."
            yes="Yes, leave"
            no="No, keep playing"
            onYes={onLeave}
            onNo={() => changePanel(undefined)}
          />
        );
      case "player": {
        const { player } = panel;
        return (
          <PlayerPanel
            player={player}
            state={state}
            totals={totals}
            onDamage={(commanderId) =>
              actions.addDamage(player.id, commanderId)
            }
            onChangePoison={(amount) => actions.changePoison(player.id, amount)}
            onUndo={actions.undo}
            onOut={(type) => goOutFromPanel(player, type)}
            onClose={closePlayerPanel}
          />
        );
      }
    }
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
          <TapButton
            ref={undoButton}
            disabled={!canUndo(state)}
            onTap={actions.undo}
          >
            Undo
          </TapButton>
          <TapButton onTap={openHistory}>History</TapButton>
          <TapButton onTap={() => changePanel({ type: "leave-question" })}>
            Leave
          </TapButton>
        </div>
        <LastChange state={state} />
      </div>

      {players.slice(playersAboveBar(players.length)).map(renderArea)}

      {openPanel && renderPanel(openPanel)}
      {outQuestion && (
        <OutQuestion
          // A new question for every player, with the focus on its first button.
          key={outQuestion.playerId}
          game={game}
          suggestion={outQuestion}
          onOut={() => actions.goOut(outQuestion.playerId, "elimination")}
          onKeepPlaying={() => actions.keepPlaying(outQuestion)}
        />
      )}
    </main>
  );
}
