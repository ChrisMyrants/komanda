import { useEffect, useState } from "react";
import type { Game } from "../game/game";
import { askToKeepData } from "../storage/askToKeepData";
import type { GameStorage, StoredGame } from "../storage/gameStorage";
import { GamePage } from "./GamePage";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { LoadingScreen } from "./LoadingScreen";
import { addStep, leavePastGames, onMove, readPlace } from "./pageHistory";
import { PastGamesPage } from "./PastGamesPage";
import type { SetupNotice } from "./savingMessages";
import { createEmptyForm, createFormFromGame } from "./setupForm";
import { SetupScreen } from "./SetupScreen";
import { useCopies } from "./useCopies";

type Page =
  | { type: "loading" }
  | { type: "setup" }
  /** The list, or with an ID the details of a game. */
  | { type: "past-games"; gameId?: string }
  /** The game as it was started or loaded. What happens in it is kept by GamePage. */
  | { type: "game"; opened: StoredGame };

/** What to say about each game that is not on the screen any more, by its ID. */
type Notices = Readonly<Record<string, SetupNotice | undefined>>;

/** Stands for the ID when it is not known which game could not be loaded. */
const UNKNOWN_GAME = "";

/**
 * Decides which page to show: the setup screen, the past games or a game. The form
 * lives here, not in the setup screen, so that it is still there after another page,
 * and can be filled in with the players of the last game.
 */
export function App({ storage }: { storage: GameStorage }) {
  const [page, setPage] = useState<Page>({ type: "loading" });
  const [form, setForm] = useState(createEmptyForm);
  const [hasMoved, setHasMoved] = useState(false);
  const [notices, setNotices] = useState<Notices>({});
  /** The setup screen shows the notice about this game. */
  const [lastGameId, setLastGameId] = useState(UNKNOWN_GAME);
  /** Counts the games that people have left, but that are still being saved or deleted. */
  const [leavingCount, setLeavingCount] = useState(0);
  const copies = useCopies(storage);

  // In development React runs this twice. That does no harm, and only the answer to
  // the second one is used.
  useEffect(() => {
    let isCurrent = true;
    loadFirstPage(storage).then(({ page, gameId = UNKNOWN_GAME, notice }) => {
      if (!isCurrent) return;
      setPage(page);
      setLastGameId(gameId);
      setNotices({ [gameId]: notice });
    });
    return () => {
      isCurrent = false;
    };
  }, [storage]);

  // The back and forward buttons lead through the past games, and to the setup screen.
  const usesHistory = page.type === "setup" || page.type === "past-games";
  useEffect(() => {
    // The game does not take part in this: there, the back button leaves the app. So
    // does the first page after a reload, which is never a past game.
    if (!usesHistory) {
      leavePastGames();
      return onMove(leavePastGames);
    }
    return onMove(() => {
      const place = readPlace();
      setPage(place ? { type: "past-games", ...place } : { type: "setup" });
      ignoreTapsForAMoment();
    });
  }, [usesHistory]);

  function openPastGames(gameId?: string) {
    addStep({ gameId });
    setPage({ type: "past-games", gameId });
    setHasMoved(true);
    ignoreTapsForAMoment();
  }

  function start(game: Game) {
    const saved = { game, putAside: [], winnerPutAside: false };
    openGame({ saved, status: "new" });
    void askToKeepData();
  }

  function openGame(opened: StoredGame) {
    setPage({ type: "game", opened });
    copies.forgetMessage();
    ignoreTapsForAMoment();
  }

  function goToSetup(
    lastGame: Game,
    leaving: Promise<unknown>,
    notice?: SetupNotice,
  ) {
    setForm(createFormFromGame(lastGame));
    setHasMoved(true);
    setPage({ type: "setup" });
    setLastGameId(lastGame.id);
    changeNotice(lastGame.id, notice);
    ignoreTapsForAMoment();
    setLeavingCount((count) => count + 1);
    void leaving.finally(() => setLeavingCount((count) => count - 1));
  }

  /**
   * An answer of the storage can come late, when another game has already started or
   * ended. It changes only what is said about its own game, never the page.
   */
  function changeNotice(gameId: string, notice: SetupNotice | undefined) {
    setNotices((notices) => ({ ...notices, [gameId]: notice }));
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
          onNoticeChange={(game, notice) => changeNotice(game.id, notice)}
        />
      );
    case "past-games":
      return (
        <PastGamesPage
          storage={storage}
          gameId={page.gameId}
          onOpenDetails={openPastGames}
          onContinue={openGame}
          onDeleted={(gameId) => changeNotice(gameId, undefined)}
          copies={copies}
        />
      );
    case "setup":
      return (
        <SetupScreen
          form={form}
          storage={storage}
          // Not before the last game is saved or deleted: its names count, and looking for
          // names must not get in the way of that.
          gamesVersion={leavingCount > 0 ? undefined : copies.loadCount}
          takesFocus={hasMoved}
          notice={notices[lastGameId]}
          hasUnsavedResult={Object.entries(notices).some(
            ([id, notice]) => id !== lastGameId && notice === "not-saved",
          )}
          onChange={setForm}
          onStart={start}
          onOpenPastGames={() => openPastGames()}
        />
      );
  }
}

interface FirstPage {
  page: Page;
  /** Only for a game that cannot be opened. */
  gameId?: string;
  notice?: SetupNotice;
}

/** Goes back to the game that was open: decision 20 in docs/architecture.md. */
async function loadFirstPage(storage: GameStorage): Promise<FirstPage> {
  try {
    const opened = await storage.loadOpenGame();
    switch (opened.type) {
      case "game":
        return { page: { type: "game", opened } };
      case "no-game":
        return { page: { type: "setup" } };
      case "unreadable":
        return {
          page: { type: "setup" },
          gameId: opened.gameId,
          notice: opened.reason,
        };
    }
  } catch {
    return { page: { type: "setup" }, notice: "load-failed" };
  }
}
