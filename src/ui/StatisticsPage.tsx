import { useLayoutEffect, useMemo, useRef } from "react";
import { calculateWinRates, type WinRate } from "../game/calculateWinRates";
import type { GameStorage } from "../storage/gameStorage";
import { Notice } from "./Notice";
import { goBack } from "./pageHistory";
import { TapButton } from "./TapButton";
import { usePastGames } from "./usePastGames";

interface StatisticsPageProps {
  storage: GameStorage;
  /** The last game is still being saved or deleted, so the numbers would be wrong. */
  isSaving: boolean;
}

/**
 * How often each player and each commander wins. The numbers appear only when all games
 * are loaded, so that they never change while someone reads them. For the same reason it
 * does not look again when a copy is loaded meanwhile, but only the next time it opens.
 */
export function StatisticsPage({ storage, isSaving }: StatisticsPageProps) {
  const { status, games, reload } = usePastGames(
    storage,
    isSaving ? undefined : 0,
  );
  const heading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  const isLoaded = status === "loaded";
  const { players, commanders } = useMemo(
    () =>
      calculateWinRates(
        isLoaded
          ? games.flatMap((past) => (past.type === "game" ? past.game : []))
          : [],
      ),
    [isLoaded, games],
  );
  const missing = games.filter(({ type }) => type === "unreadable").length;

  function tryAgain() {
    reload();
    // The button with the focus goes away.
    heading.current?.focus();
  }

  return (
    <main className="statistics">
      <h1 ref={heading} tabIndex={-1}>
        Statistics
      </h1>
      {status === "failed" && (
        <Notice
          message="Saved games cannot be loaded right now. Nothing was deleted."
          button={{ words: "Try again", onTap: tryAgain }}
        />
      )}
      {status === "loading" && (
        <p role="status" className="after-a-moment">
          Loading…
        </p>
      )}
      {isLoaded && missing > 0 && <p>{describeMissing(missing)}</p>}
      {isLoaded && players.length === 0 && (
        <p>
          No finished games yet. A game counts here when it has a winner or ends
          in a draw.
        </p>
      )}
      {players.length > 0 && (
        <div className="win-rates">
          <h2>Players</h2>
          <WinRateList lines={players} />
          <h2>Commanders</h2>
          <WinRateList lines={commanders} />
        </div>
      )}

      <div className="panel-bottom">
        <div className="line equal">
          <TapButton onTap={goBack}>Back</TapButton>
        </div>
      </div>
    </main>
  );
}

function WinRateList({ lines }: { lines: readonly WinRate[] }) {
  return (
    <ul>
      {lines.map(({ key, name, wins, games, percent }) => (
        <li key={key} className="line color-none">
          <div className="counter-name">
            <strong>{name}</strong>
            <p>
              {wins} {wins === 1 ? "win" : "wins"} in {games}{" "}
              {games === 1 ? "game" : "games"}
            </p>
          </div>
          <p className="counter">
            <span className="only-for-screen-readers">Win rate </span>
            {percent}%
          </p>
        </li>
      ))}
    </ul>
  );
}

function describeMissing(count: number): string {
  return count === 1
    ? "1 saved game cannot be opened, so it is missing from the numbers."
    : `${count} saved games cannot be opened, so they are missing from the numbers.`;
}
