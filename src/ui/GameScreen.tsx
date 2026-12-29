import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { calculateTotals } from "../game/calculateTotals";
import { calculateSuggestedDraw } from "../game/calculateSuggestedDraw";
import type { Player } from "../game/game";
import { EndGamePanel } from "./EndGamePanel";
import { describeOut, describeReasons } from "./eventWords";
import { addAllTaps, canUndo, type OutEvent } from "./gameState";
import { HistoryPanel } from "./HistoryPanel";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { LastChange } from "./LastChange";
import { Notice } from "./Notice";
import { OutQuestion } from "./OutQuestion";
import { PlayerArea } from "./PlayerArea";
import { PlayerPanel } from "./PlayerPanel";
import { Question } from "./Question";
import { reloadButton, saveMessages } from "./savingMessages";
import { playersAboveBar, rowsAroundBar, seatOf } from "./seats";
import { TapButton } from "./TapButton";
import { waitingAmount } from "./tapGroups";
import type { GameActions } from "./useGameState";
import { useScreenAwake } from "./useScreenAwake";
import { WinnerQuestion } from "./WinnerQuestion";

interface GameScreenProps {
  /** The state of the game, and the functions that change it. */
  actions: GameActions;
  /** Leaves without a result, which deletes the game. */
  onLeave: () => void;
}

type OpenPanel =
  | { type: "history" }
  | { type: "end-game" }
  | { type: "leave-question" }
  /** Commander damage and poison of this player. */
  | { type: "player"; player: Player };

/**
 * The running game. The phone lies flat on the table, and each area faces its
 * player.
 */
export function GameScreen({ actions, onLeave }: GameScreenProps) {
  const { state, saveProblem } = actions;
  const { game, waitingTaps } = state;
  const [openPanel, setOpenPanel] = useState<OpenPanel>();
  const [hasReadProblem, setHasReadProblem] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  useScreenAwake();

  // Saving works again, so the next failure is news.
  if (hasReadProblem && !saveProblem) setHasReadProblem(false);

  // What people see counts the waiting taps. So these are the totals of the game
  // as it would be if all of them were added now.
  const totals = useMemo(
    () => calculateTotals(addAllTaps(state).game),
    [state],
  );
  // The two questions are never there at once: see gameState.ts.
  const { outQuestion, winnerQuestion } = openPanel ? {} : state;
  const canBeDraw = calculateSuggestedDraw(game);

  // The button that opened this page is gone. Without this, a screen reader
  // would not notice the new page.
  useEffect(() => heading.current?.focus(), []);

  // A closed dialog gives the focus back to the button it came from. That one is
  // disabled when its player has just gone out, so the focus would be lost.
  const isCovered = Boolean(openPanel || outQuestion || winnerQuestion);
  useLayoutEffect(() => {
    const focused = document.activeElement;
    const isLost = focused === document.body || focused?.matches(":disabled");
    if (!isCovered && isLost) {
      undoButton.current?.focus({ preventScroll: true });
    }
  }, [isCovered]);

  /** Hides that saving fails, until it has worked and fails again. */
  function hideProblem() {
    setHasReadProblem(true);
    // The button with the focus goes away.
    heading.current?.focus({ preventScroll: true });
  }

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

  function endGameFromPanel(end: () => void) {
    end();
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

  /** Only a failure may be hidden: after a change elsewhere, nothing is saved. */
  function renderNotice() {
    if (saveProblem === "changed-elsewhere") {
      return (
        <Notice message={saveMessages[saveProblem]} button={reloadButton} />
      );
    }
    if (saveProblem === "failed" && !hasReadProblem) {
      return (
        <Notice
          message={saveMessages[saveProblem]}
          button={{ words: "OK", onTap: hideProblem }}
        />
      );
    }
  }

  function renderPanel(panel: OpenPanel) {
    switch (panel.type) {
      case "history":
        return (
          <HistoryPanel game={game} onClose={() => changePanel(undefined)} />
        );
      case "end-game":
        return (
          <EndGamePanel
            game={game}
            onWin={(playerId) =>
              endGameFromPanel(() => actions.endWithWinner(playerId))
            }
            onDraw={() => endGameFromPanel(actions.endWithDraw)}
            onLeave={() => changePanel({ type: "leave-question" })}
            onClose={() => changePanel(undefined)}
          />
        );
      case "leave-question":
        return (
          <Question
            question="Leave this game?"
            explanation="This game will be deleted. Your other games stay saved."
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
          <TapButton onTap={() => changePanel({ type: "end-game" })}>
            End game
          </TapButton>
        </div>
        {renderNotice() ?? <LastChange state={state} />}
      </div>

      {players.slice(playersAboveBar(players.length)).map(renderArea)}

      {openPanel && renderPanel(openPanel)}
      {outQuestion && (
        <OutQuestion
          // Everything it says. When any of it changes, this is a new question:
          // taps are ignored again, and the focus is on its first button.
          key={JSON.stringify([
            outQuestion.playerId,
            describeReasons(game, outQuestion),
            canBeDraw,
          ])}
          game={game}
          suggestion={outQuestion}
          canBeDraw={canBeDraw}
          onDraw={actions.endWithDraw}
          onOut={() => actions.goOut(outQuestion.playerId, "elimination")}
          onKeepPlaying={() => actions.keepPlaying(outQuestion)}
        />
      )}
      {winnerQuestion && (
        <WinnerQuestion
          game={game}
          playerId={winnerQuestion}
          onWin={() => actions.endWithWinner(winnerQuestion)}
          onKeepPlaying={actions.putWinnerAside}
        />
      )}
    </main>
  );
}
