import { useLayoutEffect, useRef, useState } from "react";
import { findGameEnd } from "../game/gameStatus";
import { normalizeName } from "../game/normalizeName";
import type { PastGame, ReadablePastGame } from "../storage/gameStorage";
import { playerName } from "./eventWords";
import { HistoryList } from "./HistoryList";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { LifeTotalsList } from "./LifeTotalsList";
import { Notice } from "./Notice";
import { goBack } from "./pageHistory";
import { describePastGame, unreadableMessages } from "./pastGameWords";
import { Question } from "./Question";
import { StandingsList } from "./StandingsList";
import { TapButton } from "./TapButton";

interface PastGameDetailsProps {
  past: PastGame;
  /** What went wrong with opening or deleting it. */
  notice: string | undefined;
  isDeleting: boolean;
  onContinue: () => void;
  onDelete: () => void;
}

/** One saved game. It can be read, continued if it is not finished, and deleted. */
export function PastGameDetails({
  past,
  notice,
  isDeleting,
  onContinue,
  onDelete,
}: PastGameDetailsProps) {
  const [isAsking, setIsAsking] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const { date, result, players } = describePastGame(past);
  const canContinue = past.type === "game" && !findGameEnd(past.game);

  // The list may have been scrolled far down.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    heading.current?.focus({ preventScroll: true });
  }, []);

  function ask(isAsking: boolean) {
    setIsAsking(isAsking);
    ignoreTapsForAMoment();
  }

  return (
    <main className="past-games">
      <h1 ref={heading} tabIndex={-1}>
        {result}
      </h1>
      <p className="game-date">{date}</p>

      {past.type === "game" ? (
        <GameFacts past={past} />
      ) : (
        <p>{unreadableMessages[past.reason]}</p>
      )}

      {/* The message is beside the buttons that lead to it, so it is always in sight. */}
      <div className="panel-bottom">
        {notice && <Notice message={notice} />}
        <div className="actions">
          {canContinue && (
            <div className="line">
              <TapButton className="main-action" onTap={onContinue}>
                Continue this game
              </TapButton>
            </div>
          )}
          <div className="line equal">
            <TapButton onTap={goBack}>Back</TapButton>
            <TapButton onTap={() => ask(true)}>
              {isDeleting ? "Deleting…" : "Delete game"}
            </TapButton>
          </div>
        </div>
      </div>

      {isAsking && (
        <Question
          question="Delete this game?"
          explanation={
            <>
              <p>{players ? `${date}: ${players}` : date}</p>
              {past.type === "unreadable" && (
                <p>
                  It cannot be opened now, so the app cannot show what is in it.
                </p>
              )}
              <p>You cannot get it back. Your other games stay saved.</p>
            </>
          }
          yes="Yes, delete"
          no="No, keep"
          onYes={() => {
            ask(false);
            onDelete();
          }}
          onNo={() => ask(false)}
        />
      )}
    </main>
  );
}

/** Everything that is known about a game that can be read. */
function GameFacts({ past }: { past: ReadablePastGame }) {
  const { game, note = "" } = past;
  // Only spaces look like no note at all.
  const hasNote = normalizeName(note) !== "";
  return (
    <>
      <p>
        Starting life {game.startingLife}.{" "}
        {playerName(game, game.firstPlayerId)} went first.
      </p>
      {findGameEnd(game) ? (
        <StandingsList game={game} />
      ) : (
        <LifeTotalsList game={game} />
      )}
      {hasNote && (
        <section className="note">
          <h2>Note</h2>
          <p>{note}</p>
        </section>
      )}
      <section className="history">
        <h2>History</h2>
        <HistoryList game={game} />
      </section>
    </>
  );
}
