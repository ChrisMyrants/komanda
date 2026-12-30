import { useId } from "react";
import { MAX_COMMANDERS } from "../game/createGame";
import type { SetupProblem } from "../game/findSetupProblems";
import type { Player } from "../game/game";
import {
  suggestCommanderNames,
  suggestPlayerNames,
  type UsedNames,
} from "../game/suggestNames";
import { NameField } from "./NameField";
import { problemMessages } from "./problemMessages";
import { emptyCommander } from "./setupForm";

interface PlayerCardProps {
  player: Player;
  /** Everyone in the new game. A name in another field is not suggested. */
  players: readonly Player[];
  usedNames: UsedNames;
  /** The place in the list, from 1. It also decides the colour. */
  number: number;
  goesFirst: boolean;
  canRemove: boolean;
  problems: readonly SetupProblem[];
  onChange: (player: Player) => void;
  onGoFirst: () => void;
  onRemove: () => void;
}

/** The fields of one player. The data itself lives in App. */
export function PlayerCard({
  player,
  players,
  usedNames,
  number,
  goesFirst,
  canRemove,
  problems,
  onChange,
  onGoFirst,
  onRemove,
}: PlayerCardProps) {
  const titleId = useId();
  const { commanders } = player;
  const canAddCommander = commanders.length < MAX_COMMANDERS;

  const nameProblem = problems.find(
    (problem) => "playerId" in problem && problem.playerId === player.id,
  );

  function commanderError(commanderId: string): string | undefined {
    const problem = problems.find(
      (problem) =>
        "commanderId" in problem && problem.commanderId === commanderId,
    );
    return problem && problemMessages[problem.reason];
  }

  function renameCommander(commanderId: string, name: string) {
    onChange({
      ...player,
      commanders: commanders.map((commander) =>
        commander.id === commanderId ? { ...commander, name } : commander,
      ),
    });
  }

  function toggleSecondCommander() {
    onChange({
      ...player,
      commanders: canAddCommander
        ? [...commanders, emptyCommander()]
        : commanders.slice(0, -1),
    });
  }

  return (
    <div
      className={`player color-${number}`}
      role="group"
      aria-labelledby={titleId}
    >
      <h3 id={titleId}>Player {number}</h3>

      <NameField
        label={`Name of player ${number}`}
        placeholder="Name"
        value={player.name}
        error={nameProblem && problemMessages[nameProblem.reason]}
        suggest={() => suggestPlayerNames(usedNames, players, player.id)}
        onChange={(name) => onChange({ ...player, name })}
      >
        <button
          type="button"
          className="choice"
          aria-label={`Player ${number} goes first`}
          aria-pressed={goesFirst}
          onClick={onGoFirst}
        >
          {goesFirst ? "Goes first" : "First?"}
        </button>
        <button
          type="button"
          className="sign"
          aria-label={`Remove player ${number}`}
          disabled={!canRemove}
          onClick={onRemove}
        >
          ×
        </button>
      </NameField>

      {commanders.map((commander, index) => (
        <NameField
          key={commander.id}
          label={
            index === 0
              ? `Commander of player ${number}`
              : `Second commander of player ${number}`
          }
          placeholder={index === 0 ? "Commander" : "Second commander"}
          value={commander.name}
          error={commanderError(commander.id)}
          suggest={() => suggestCommanderNames(usedNames, player, commander.id)}
          onChange={(name) => renameCommander(commander.id, name)}
        >
          {/* One button that adds and removes, so that it stays in place and
              keeps the keyboard focus. */}
          {index === 0 && (
            <button
              type="button"
              aria-label={
                canAddCommander
                  ? `Add partner: second commander of player ${number}`
                  : `Remove partner: second commander of player ${number}`
              }
              onClick={toggleSecondCommander}
            >
              {canAddCommander ? "+ Partner" : "− Partner"}
            </button>
          )}
        </NameField>
      ))}
    </div>
  );
}
