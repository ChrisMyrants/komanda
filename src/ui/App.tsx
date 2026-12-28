import { useState } from "react";
import type { Game } from "../game/game";
import { GameStartedPage } from "./GameStartedPage";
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

  if (game) {
    return <GameStartedPage game={game} onBack={() => setGame(undefined)} />;
  }
  return <SetupScreen form={form} onChange={setForm} onStart={setGame} />;
}
