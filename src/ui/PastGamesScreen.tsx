import { useLayoutEffect, useRef } from "react";
import { goBack } from "./pageHistory";
import { Notice } from "./Notice";
import { PastGameButton } from "./PastGameButton";
import { CopyButtons } from "./CopyButtons";
import { busyMessages } from "./copyMessages";
import { TapButton } from "./TapButton";
import type { Copies } from "./useCopies";
import type { PastGamesList } from "./usePastGames";

/** Where people were in the list when they opened a game. */
export interface ListPosition {
  readonly scrollY: number;
  readonly openedId?: string;
}

interface PastGamesScreenProps extends PastGamesList {
  /** What went wrong with one of the games. */
  notice: string | undefined;
  /** Where to start. */
  position: ListPosition;
  onOpen: (gameId: string) => void;
  onTryAgain: () => void;
  copies: Copies;
}

/** All saved games, newest first. */
export function PastGamesScreen({
  status,
  games,
  notice,
  position,
  onOpen,
  onTryAgain,
  copies,
}: PastGamesScreenProps) {
  const { scrollY, openedId } = position;
  const { busyWith, message } = copies;
  const heading = useRef<HTMLHeadingElement>(null);
  const list = useRef<HTMLUListElement>(null);

  // Back to the same place, with the focus on the game that was opened. The heading
  // takes the focus the first time, and when that game was deleted.
  useLayoutEffect(() => {
    window.scrollTo(0, scrollY);
    const buttons = [...(list.current?.querySelectorAll("button") ?? [])];
    const opened = buttons.find(({ value }) => value === openedId);
    (opened ?? heading.current)?.focus({ preventScroll: true });
  }, [scrollY, openedId]);

  function tryAgain() {
    onTryAgain();
    // The button with the focus goes away.
    heading.current?.focus();
  }

  return (
    <main className="past-games">
      <h1 ref={heading} tabIndex={-1}>
        Past games
      </h1>
      <CopyButtons copies={copies} canSave={games.length > 0} />
      {status === "failed" && (
        <Notice
          message="Saved games cannot be loaded right now. Nothing was deleted."
          button={{ words: "Try again", onTap: tryAgain }}
        />
      )}
      {status === "loading" && games.length === 0 && (
        <p role="status" className="after-a-moment">
          Loading…
        </p>
      )}
      {status === "loaded" && games.length === 0 && (
        <p>No games yet. Every game you play is saved here.</p>
      )}

      <ul ref={list} className="game-list">
        {games.map((game) => (
          <li key={game.id}>
            <PastGameButton past={game} onOpen={() => onOpen(game.id)} />
          </li>
        ))}
      </ul>

      {/* The messages are here because the list can be scrolled far down. */}
      <div className="panel-bottom">
        {notice && <Notice message={notice} />}
        {message?.isProblem && <Notice message={message.words} />}
        {/* Always there: a screen reader reads only what changes in it. */}
        <p role="status" className="copy-status">
          {busyWith && busyMessages[busyWith]}
          {message && !message.isProblem && message.words}
        </p>
        <div className="line equal">
          <TapButton onTap={goBack}>Back</TapButton>
        </div>
      </div>
    </main>
  );
}
