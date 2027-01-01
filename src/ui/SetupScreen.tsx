import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { version } from "../../package.json";
import { createGame, MAX_PLAYERS, MIN_PLAYERS } from "../game/createGame";
import { findSetupProblems } from "../game/findSetupProblems";
import type { SetupProblem } from "../game/findSetupProblems";
import type { Game, Player } from "../game/game";
import { normalizeName } from "../game/normalizeName";
import type { GameStorage } from "../storage/gameStorage";
import { createId } from "./createId";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { Notice } from "./Notice";
import { PlayerCard } from "./PlayerCard";
import { problemMessages } from "./problemMessages";
import { Question } from "./Question";
import {
  olderResultMessage,
  problemsWithoutReload,
  reloadButton,
  setupMessages,
  type SetupNotice,
} from "./savingMessages";
import {
  addPlayer,
  changePlayer,
  chooseRandomFirstPlayer,
  hasTypedText,
  readWholeNumber,
  removePlayer,
} from "./setupForm";
import type { SetupForm } from "./setupForm";
import { StartingLifeField } from "./StartingLifeField";
import { useUsedNames } from "./useUsedNames";

interface SetupScreenProps {
  form: SetupForm;
  storage: GameStorage;
  /**
   * Changes when the saved games may have changed while this screen is open. Undefined
   * while the last game is still being saved or deleted.
   */
  gamesVersion: number | undefined;
  /** After another page, but not when the app opens: then nothing has the focus yet. */
  takesFocus: boolean;
  /** A problem with the saved games, to show above the form. */
  notice: SetupNotice | undefined;
  /** An older game than the one of the notice has a result that is not saved. */
  hasUnsavedResult: boolean;
  onChange: (form: SetupForm) => void;
  onStart: (game: Game) => void;
  onOpenPastGames: () => void;
  onOpenStatistics: () => void;
  onOpenReleaseNotes: () => void;
}

export function SetupScreen({
  form,
  storage,
  gamesVersion,
  takesFocus,
  notice,
  hasUnsavedResult,
  onChange,
  onStart,
  onOpenPastGames,
  onOpenStatistics,
  onOpenReleaseNotes,
}: SetupScreenProps) {
  // Found when "Start game" is tapped, not while typing: nobody wants to read
  // that a name is missing before having had the time to write it.
  const [problems, setProblems] = useState<SetupProblem[]>([]);
  const [playerToRemove, setPlayerToRemove] = useState<Player>();
  const screen = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const addPlayerButton = useRef<HTMLButtonElement>(null);
  const firstPlayerMessage = useRef<HTMLParagraphElement>(null);

  // Loading them can end while people are typing, and then the list of suggestions opens
  // or changes under the finger. No other change of the names does that.
  const usedNames = useUsedNames(storage, gamesVersion);
  useLayoutEffect(() => {
    if (screen.current?.querySelector('[role="listbox"]')) {
      ignoreTapsForAMoment();
    }
  }, [usedNames]);

  // The button that led here is gone. This also scrolls to the top.
  useEffect(() => {
    if (takesFocus) heading.current?.focus();
  }, [takesFocus]);

  // An effect, because the fields are marked as invalid only after React has
  // drawn the problems. The page order decides which one is the first. That nobody is
  // chosen to go first comes after all fields, and has no field of its own: there the
  // message gets the focus, so that it is in view and read aloud. Not "Random first",
  // where a second press of Enter would choose someone by accident.
  useEffect(() => {
    const field = screen.current?.querySelector<HTMLElement>(
      '[aria-invalid="true"]',
    );
    (field ?? firstPlayerMessage.current)?.focus();
  }, [problems]);

  function start() {
    const { players, firstPlayerId } = form;
    const startingLife = readWholeNumber(form.startingLife);

    const found = findSetupProblems({ players, firstPlayerId, startingLife });
    setProblems(found);
    // Without a first player there is always a problem. TypeScript cannot know that.
    if (found.length > 0 || firstPlayerId === undefined) {
      // The page is about to jump to the first problem.
      ignoreTapsForAMoment();
      return;
    }

    const result = createGame({
      id: createId(),
      startedAt: Date.now(),
      players,
      firstPlayerId,
      startingLife,
    });
    // Only a mistake in our code can cause this, so there is nothing to show.
    if (!result.ok) throw new Error(`Game refused: ${result.reason}`);
    onStart(result.game);
  }

  function askToRemove(player: Player) {
    if (!hasTypedText(player)) {
      remove(player);
      return;
    }
    setPlayerToRemove(player);
    ignoreTapsForAMoment();
  }

  function closeQuestion() {
    setPlayerToRemove(undefined);
    ignoreTapsForAMoment();
  }

  function remove(player: Player) {
    // flushSync draws the page at once, instead of after this function. The
    // button that was pressed is then gone, and the focus needs a new place.
    // "+ Add player" always works after a removal.
    flushSync(() => {
      onChange(removePlayer(form, player.id));
      setPlayerToRemove(undefined);
    });
    addPlayerButton.current?.focus({ preventScroll: true });
  }

  /** The player's name, or their number while they have none. */
  function nameOrNumber(player: Player): string {
    const number = form.players.indexOf(player) + 1;
    return normalizeName(player.name) || `player ${number}`;
  }

  const lifeProblem = problems.find(
    ({ reason }) => reason === "invalid-starting-life",
  );
  const firstPlayerProblem = problems.find(
    ({ reason }) => reason === "unknown-player",
  );
  const isFirstChosen = form.firstPlayerId !== undefined;
  const firstPlayerNumber =
    form.players.findIndex(({ id }) => id === form.firstPlayerId) + 1;

  // Not a <form>: there, the Enter key of a phone keyboard would start the game,
  // and show every problem, after the first name.
  return (
    <main ref={screen}>
      <h1 className="app-name">komanda</h1>
      <div className="line setup-top">
        <h2 ref={heading} tabIndex={-1} className="page-title">
          New game
        </h2>
        <button type="button" onClick={onOpenPastGames}>
          Past games
        </button>
        <button type="button" onClick={onOpenStatistics}>
          Statistics
        </button>
      </div>

      {notice && (
        <Notice
          message={
            hasUnsavedResult
              ? `${setupMessages[notice]} ${olderResultMessage}`
              : setupMessages[notice]
          }
          // A reload would lose the result.
          button={
            hasUnsavedResult || problemsWithoutReload.includes(notice)
              ? undefined
              : reloadButton
          }
        />
      )}

      <StartingLifeField
        value={form.startingLife}
        error={lifeProblem && problemMessages[lifeProblem.reason]}
        onChange={(startingLife) => onChange({ ...form, startingLife })}
      />

      {form.players.map((player, index) => (
        <PlayerCard
          key={player.id}
          player={player}
          players={form.players}
          usedNames={usedNames}
          number={index + 1}
          goesFirst={player.id === form.firstPlayerId}
          canRemove={form.players.length > MIN_PLAYERS}
          problems={problems}
          onChange={(changed) => onChange(changePlayer(form, changed))}
          onGoFirst={() => onChange({ ...form, firstPlayerId: player.id })}
          onRemove={() => askToRemove(player)}
        />
      ))}

      <div className="line equal">
        <button
          ref={addPlayerButton}
          type="button"
          disabled={form.players.length >= MAX_PLAYERS}
          onClick={() => onChange(addPlayer(form))}
        >
          + Add player
        </button>
        <button
          type="button"
          onClick={() => onChange(chooseRandomFirstPlayer(form))}
        >
          Random first
        </button>
      </div>
      {/* The message lies over the status, in a place that always has room for it: if
          the page moved, the second tap of a double tap would press something else. */}
      <div
        className="who-goes-first"
        data-longest={problemMessages["unknown-player"]}
      >
        {/* The chosen card may be off the screen. A screen reader reads a
            "status" aloud when it changes. */}
        <p role="status">
          {isFirstChosen
            ? `Player ${firstPlayerNumber} goes first`
            : "Nobody is chosen to go first yet"}
        </p>
        {/* Unlike the other messages it goes away at once: a choice is never half made. */}
        {firstPlayerProblem && !isFirstChosen && (
          <p ref={firstPlayerMessage} tabIndex={-1} className="error">
            {problemMessages[firstPlayerProblem.reason]}
          </p>
        )}
      </div>

      <button type="button" className="main-action" onClick={start}>
        Start game
      </button>

      {/* The words that Wizards' fan content policy asks for. Do not change them. */}
      <p className="unofficial">
        komanda is unofficial Fan Content permitted under the{" "}
        <a
          href="https://company.wizards.com/en/legal/fancontentpolicy"
          target="_blank"
          rel="noopener noreferrer"
        >
          Fan Content Policy
        </a>
        . Not approved/endorsed by Wizards. Portions of the materials used are
        property of Wizards of the Coast. ©Wizards of the Coast LLC.
      </p>

      <button type="button" className="version" onClick={onOpenReleaseNotes}>
        Version {version}
      </button>

      {playerToRemove && (
        <Question
          question={`Remove ${nameOrNumber(playerToRemove)}?`}
          explanation="What is typed for this player will be lost."
          yes="Yes, remove"
          no="No, keep"
          onYes={() => {
            remove(playerToRemove);
            ignoreTapsForAMoment();
          }}
          onNo={closeQuestion}
        />
      )}
    </main>
  );
}
