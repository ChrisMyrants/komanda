import { useState } from "react";
import type { Game } from "../game/game";
import { GameScreen } from "./GameScreen";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { createEmptyForm } from "./setupForm";
import { SetupScreen } from "./SetupScreen";

/**
 * Decides which screen to show. The form
 * lives here, not in the setup screen, so that it is still filled in when
 * someone comes back from the game.
 */
export function App() {
  const [form, setForm] = useState(createEmptyForm);
  // The game as it was started. What happens in it is kept by the game screen.
  const [startedGame, setStartedGame] = useState<Game>();

  /** Opens the page of this game, or the setup screen if there is none. */
  function changePage(nextGame: Game | undefined) {
    setStartedGame(nextGame);
    ignoreTapsForAMoment();
  }

  if (startedGame) {
    return (
      <GameScreen
        startedGame={startedGame}
        onLeave={() => changePage(undefined)}
      />
    );
  }
  return <SetupScreen form={form} onChange={setForm} onStart={changePage} />;
}
