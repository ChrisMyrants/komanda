import { useState } from "react";
import type { Game } from "../game/game";
import { GameStartedPage } from "./GameStartedPage";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { createEmptyForm } from "./setupForm";
import { SetupScreen } from "./SetupScreen";

/**
 * Holds the state of the whole app and decides which screen to show. The form
 * lives here, not in the setup screen, so that it is still filled in when
 * someone comes back from the game.
 */
export function App() {
  const [form, setForm] = useState(createEmptyForm);
  const [game, setGame] = useState<Game>();

  /** Opens the page of this game, or the setup screen if there is none. */
  function changePage(nextGame: Game | undefined) {
    setGame(nextGame);
    ignoreTapsForAMoment();
  }

  if (game) {
    return <GameStartedPage game={game} onBack={() => changePage(undefined)} />;
  }
  return <SetupScreen form={form} onChange={setForm} onStart={changePage} />;
}
