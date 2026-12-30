import { useEffect, useState } from "react";
import type { Game } from "../game/game";
import { askToKeepData } from "../storage/askToKeepData";
import type { GameStorage, StoredGame } from "../storage/gameStorage";
import { GamePage } from "./GamePage";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { LoadingScreen } from "./LoadingScreen";
import type { SetupNotice } from "./savingMessages";
import { createEmptyForm, createFormFromGame } from "./setupForm";
import { SetupScreen } from "./SetupScreen";

type Page =
  | { type: "loading" }
  | { type: "setup"; notice?: SetupNotice; lastGameId?: string }
  /** The game as it was started or loaded. What happens in it is kept by GamePage. */
  | { type: "game"; opened: StoredGame };

/**
 * Decides which page to show: the setup screen or a game. The form
 * lives here, not in the setup screen, so that it can be filled in with the
 * players of the last game.
 */
export function App({ storage }: { storage: GameStorage }) {
  const [page, setPage] = useState<Page>({ type: "loading" });
  const [form, setForm] = useState(createEmptyForm);
  const [hasPlayed, setHasPlayed] = useState(false);

  // In development React runs this twice. That does no harm, and only the answer to
  // the second one is used.
  useEffect(() => {
    let isCurrent = true;
    loadFirstPage(storage).then((page) => {
      if (isCurrent) setPage(page);
    });
    return () => {
      isCurrent = false;
    };
  }, [storage]);

  function start(game: Game) {
    const saved = { game, putAside: [], winnerPutAside: false };
    setPage({ type: "game", opened: { saved, status: "new" } });
    ignoreTapsForAMoment();
    void askToKeepData();
  }

  function goToSetup(lastGame: Game, notice?: SetupNotice) {
    setForm(createFormFromGame(lastGame));
    setHasPlayed(true);
    setPage({ type: "setup", notice, lastGameId: lastGame.id });
    ignoreTapsForAMoment();
  }

  /** The answer can come late, when another game has already started or ended. */
  function showOnSetup(lastGame: Game, notice: SetupNotice | undefined) {
    setPage((page) =>
      page.type === "setup" && page.lastGameId === lastGame.id
        ? { ...page, notice }
        : page,
    );
  }

  switch (page.type) {
    case "loading":
      return <LoadingScreen />;
    case "game":
      return (
        <GamePage
          // Never the state of an earlier game.
          key={page.opened.saved.game.id}
          opened={page.opened}
          storage={storage}
          onLeave={goToSetup}
          onNoticeChange={showOnSetup}
        />
      );
    case "setup":
      return (
        <SetupScreen
          form={form}
          takesFocus={hasPlayed}
          notice={page.notice}
          onChange={setForm}
          onStart={start}
        />
      );
  }
}

/** Goes back to the game that was open: decision 20 in docs/architecture.md. */
async function loadFirstPage(storage: GameStorage): Promise<Page> {
  try {
    const opened = await storage.loadOpenGame();
    switch (opened.type) {
      case "game":
        return { type: "game", opened };
      case "no-game":
        return { type: "setup" };
      case "unreadable":
        return { type: "setup", notice: opened.reason };
    }
  } catch {
    return { type: "setup", notice: "load-failed" };
  }
}
