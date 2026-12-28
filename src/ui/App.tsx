import { useState } from "react";
import type { Game } from "../game/game";
import { GamePage } from "./GamePage";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { createEmptyForm } from "./setupForm";
import { SetupScreen } from "./SetupScreen";

/**
 * Decides which page to show: the setup screen or a game. The form
 * lives here, not in the setup screen, so that it is still filled in when
 * someone comes back from the game.
 */
export function App() {
  const [form, setForm] = useState(createEmptyForm);
  // The game as it was started. What happens in it is kept by GamePage.
  const [startedGame, setStartedGame] = useState<Game>();
  const [hasPlayed, setHasPlayed] = useState(false);

  function start(game: Game) {
    setStartedGame(game);
    setHasPlayed(true);
    ignoreTapsForAMoment();
  }

  function goToSetup() {
    setStartedGame(undefined);
    ignoreTapsForAMoment();
  }

  if (startedGame) {
    return (
      <GamePage
        // Never the state of an earlier game.
        key={startedGame.id}
        startedGame={startedGame}
        onLeave={goToSetup}
      />
    );
  }
  return (
    <SetupScreen
      form={form}
      takesFocus={hasPlayed}
      onChange={setForm}
      onStart={start}
    />
  );
}
