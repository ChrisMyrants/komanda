import type { Game } from "../game/game";
import { findGameEnd } from "../game/gameStatus";
import type { SaveProblem } from "../storage/gameSaver";
import type { GameStorage, StoredGame } from "../storage/gameStorage";
import { GameScreen } from "./GameScreen";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { ResultScreen } from "./ResultScreen";
import type { SetupNotice } from "./savingMessages";
import { useGameState } from "./useGameState";

interface GamePageProps {
  /** The game as it was started or loaded. From here on, useGameState keeps it. */
  opened: StoredGame;
  storage: GameStorage;
  /**
   * Goes to the setup screen, with the players of this game. `leaving` ends when the
   * storage has nothing more to do for this game. It never fails.
   */
  onLeave: (
    game: Game,
    leaving: Promise<unknown>,
    notice?: SetupNotice,
  ) => void;
  /** Called after onLeave, when the storage answers or takes too long. */
  onNoticeChange: (game: Game, notice: SetupNotice | undefined) => void;
}

/**
 * One game, from its start to its result. The state lives here, above both
 * screens, so that undo can go back from the result to the running game.
 */
export function GamePage({
  opened,
  storage,
  onLeave,
  onNoticeChange,
}: GamePageProps) {
  const actions = useGameState(opened, storage);
  const { game } = actions.state;
  const end = findGameEnd(game);

  function undoEnd() {
    actions.undo();
    ignoreTapsForAMoment();
  }

  // Neither waits for the storage: a slow or broken one must not keep people here.
  function startNewGame() {
    const closing = actions.saver.close((problem) =>
      onNoticeChange(game, noticeAfterClosing(problem)),
    );
    onLeave(game, closing, noticeAfterClosing(actions.saveProblem));
  }

  async function deleteGame() {
    const deleting = actions.saver.delete(() =>
      onNoticeChange(game, "delete-failed"),
    );
    onLeave(game, deleting);
    onNoticeChange(game, noticeAfterDeleting(await deleting));
  }

  if (end) {
    return (
      <ResultScreen
        game={game}
        end={end}
        note={actions.state.note}
        saveProblem={actions.saveProblem}
        onNoteChange={actions.changeNote}
        onUndo={undoEnd}
        onNewGame={startNewGame}
      />
    );
  }
  return <GameScreen actions={actions} onLeave={deleteGame} />;
}

/** A game that was opened in another tab is safe there. */
function noticeAfterClosing(problem: SaveProblem | undefined) {
  return problem === "failed" ? "not-saved" : undefined;
}

function noticeAfterDeleting(problem: SaveProblem | undefined) {
  if (problem === "failed") return "delete-failed";
  if (problem === "opened-elsewhere") return "not-deleted";
}
