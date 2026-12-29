import type { Game } from "../game/game";
import { findGameEnd } from "../game/gameStatus";
import { GameScreen } from "./GameScreen";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { ResultScreen } from "./ResultScreen";
import { useGameState } from "./useGameState";

interface GamePageProps {
  /** The game as it was started. From here on, useGameState keeps it. */
  startedGame: Game;
  /** Goes back to the setup screen. The game is lost. */
  onLeave: () => void;
}

/**
 * One game, from its start to its result. The state lives here, above both
 * screens, so that undo can go back from the result to the running game.
 */
export function GamePage({ startedGame, onLeave }: GamePageProps) {
  const actions = useGameState(startedGame);
  const { game } = actions.state;
  const end = findGameEnd(game);

  function undoEnd() {
    actions.undo();
    ignoreTapsForAMoment();
  }

  if (end) {
    return (
      <ResultScreen
        game={game}
        end={end}
        onUndo={undoEnd}
        onNewGame={onLeave}
      />
    );
  }
  return <GameScreen actions={actions} onLeave={onLeave} />;
}
