import type { Game } from "../game/game";
import { findGameEnd } from "../game/gameStatus";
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
  /** Goes to the setup screen, with the players of this game. */
  onLeave: (game: Game) => void;
  /** Called after onLeave, if the game that should be deleted is still there. */
  onNotDeleted: (notice: SetupNotice) => void;
}

/**
 * One game, from its start to its result. The state lives here, above both
 * screens, so that undo can go back from the result to the running game.
 */
export function GamePage({
  opened,
  storage,
  onLeave,
  onNotDeleted,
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
    void actions.saver.close();
    onLeave(game);
  }

  async function deleteGame() {
    const deleting = actions.saver.delete();
    onLeave(game);
    const problem = await deleting;
    if (problem === "failed") onNotDeleted("delete-failed");
    if (problem === "changed-elsewhere") onNotDeleted("not-deleted");
  }

  if (end) {
    return (
      <ResultScreen
        game={game}
        end={end}
        saveProblem={actions.saveProblem}
        onUndo={undoEnd}
        onNewGame={startNewGame}
      />
    );
  }
  return <GameScreen actions={actions} onLeave={deleteGame} />;
}
