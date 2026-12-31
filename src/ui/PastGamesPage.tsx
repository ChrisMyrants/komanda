import { useEffect, useState } from "react";
import type { GameStorage, StoredGame } from "../storage/gameStorage";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { LoadingScreen } from "./LoadingScreen";
import { goBack, readPlace } from "./pageHistory";
import { PastGameDetails } from "./PastGameDetails";
import { PastGamesScreen, type ListPosition } from "./PastGamesScreen";
import { describePastGame } from "./pastGameWords";
import type { Copies } from "./useCopies";
import { usePastGames } from "./usePastGames";

interface PastGamesPageProps {
  storage: GameStorage;
  /** The game to show the details of. Without one, the list is shown. */
  gameId: string | undefined;
  onOpenDetails: (gameId: string) => void;
  /** Called when the game belongs to this tab and can go on the screen. */
  onContinue: (opened: StoredGame) => void;
  onDeleted: (gameId: string) => void;
  /** Saving and loading a copy. It lives in App, because it goes on after this page. */
  copies: Copies;
}

/**
 * The list of past games, and the details of one. The games are loaded here, above both
 * screens, so that going back to the list does not load them again.
 */
export function PastGamesPage({
  storage,
  gameId,
  onOpenDetails,
  onContinue,
  onDeleted,
  copies,
}: PastGamesPageProps) {
  const { status, games, reload, remove } = usePastGames(
    storage,
    copies.loadCount,
  );
  /** It names the game, because another one may be on the screen by then. */
  const [notice, setNotice] = useState<string>();
  /** The game that "Continue this game" is loading. */
  const [openingId, setOpeningId] = useState<string>();
  const [deletingId, setDeletingId] = useState<string>();
  const [position, setPosition] = useState<ListPosition>({ scrollY: 0 });

  const past = games.find(({ id }) => id === gameId);

  // The game was just deleted, or the forward button of the browser leads to one that
  // was deleted before. Its step in the history has nothing to show any more.
  const isGone = gameId !== undefined && status === "loaded" && !past;
  useEffect(() => {
    if (isGone) goBack();
  }, [isGone]);

  function openDetails(id: string) {
    setNotice(undefined);
    copies.forgetMessage();
    setPosition({ scrollY: window.scrollY, openedId: id });
    onOpenDetails(id);
  }

  async function continueGame(id: string, date: string) {
    setNotice(undefined);
    setOpeningId(id);
    ignoreTapsForAMoment();
    const result = await storage.openGame(id).catch(() => "failed" as const);
    setOpeningId(undefined);
    // The answer came late, and people have gone back.
    const place = readPlace();
    if (place?.type !== "past-games" || place.gameId !== id) return;

    if (result === "failed") {
      setNotice(
        `The game of ${date} could not be opened right now. Try again.`,
      );
    } else if (result.type === "game") {
      onContinue(result);
    } else {
      // Another tab has deleted it, or it is damaged now. The list knows.
      setNotice(
        `The game of ${date} was changed or deleted in another tab, and cannot be opened.`,
      );
      reload();
    }
  }

  async function deleteGame(id: string, date: string) {
    if (deletingId === id) return;
    setNotice(undefined);
    setDeletingId(id);
    try {
      await storage.deletePastGame(id);
      remove(id);
      onDeleted(id);
    } catch {
      setNotice(
        `The game of ${date} could not be deleted. It is still in the list.`,
      );
    }
    setDeletingId(undefined);
  }

  if (gameId !== undefined && gameId === openingId) return <LoadingScreen />;
  if (past) {
    const { date } = describePastGame(past);
    return (
      <PastGameDetails
        key={past.id}
        past={past}
        notice={notice}
        isDeleting={past.id === deletingId}
        onContinue={() => void continueGame(past.id, date)}
        onDelete={() => void deleteGame(past.id, date)}
      />
    );
  }
  return (
    <PastGamesScreen
      status={status}
      games={games}
      notice={notice}
      position={position}
      onOpen={openDetails}
      onTryAgain={reload}
      copies={{
        ...copies,
        save() {
          setNotice(undefined);
          copies.save();
        },
        load(file) {
          setNotice(undefined);
          copies.load(file);
        },
      }}
    />
  );
}
