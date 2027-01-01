import { isWholeNumber } from "./checks";
import type { Player } from "./game";
import type { RefusalReason } from "./gameResult";
import { normalizeName } from "./normalizeName";

/** The part of a new game that people fill in on the setup screen. */
export interface SetupData {
  readonly players: readonly Player[];
  /** Undefined until someone is chosen. */
  readonly firstPlayerId: string | undefined;
  readonly startingLife: number;
}

/** A problem with a name, and the ID of the player or commander that has it. */
export type NameProblem =
  | {
      readonly reason: "empty-player-name" | "duplicate-player-name";
      readonly playerId: string;
    }
  | {
      readonly reason: "empty-commander-name";
      readonly commanderId: string;
    };

/** One thing to correct, and where it is. */
export type SetupProblem =
  | NameProblem
  /** Nobody in the game is chosen to go first. */
  | { readonly reason: "unknown-player" }
  | { readonly reason: "invalid-starting-life" };

/** The reasons a person can cause, and correct, on the setup screen. */
export type SetupReason = Extract<RefusalReason, SetupProblem["reason"]>;

/**
 * Finds everything to correct before the game can start, so that a screen can
 * show it all at once. `createGame` uses the same rules, but stops at the first
 * problem.
 */
export function findSetupProblems(data: SetupData): SetupProblem[] {
  const problems: SetupProblem[] = findNameProblems(data.players);
  if (!data.players.some(({ id }) => id === data.firstPlayerId)) {
    problems.push({ reason: "unknown-player" });
  }
  if (!isValidStartingLife(data.startingLife)) {
    problems.push({ reason: "invalid-starting-life" });
  }
  return problems;
}

/** Grouped by reason, because `createGame` reports the reasons in this order. */
export function findNameProblems(players: readonly Player[]): NameProblem[] {
  const commanders = players.flatMap((player) => player.commanders);
  const keys = players.map(({ name }) => nameKey(name));

  return [
    ...players
      .filter(({ name }) => isEmptyName(name))
      .map(
        ({ id }) => ({ reason: "empty-player-name", playerId: id }) as const,
      ),
    ...commanders
      .filter(({ name }) => isEmptyName(name))
      .map(
        ({ id }) =>
          ({ reason: "empty-commander-name", commanderId: id }) as const,
      ),
    ...players
      // Two empty names are not "the same name": each one is only empty.
      .filter(({ name }) => !isEmptyName(name))
      .filter(
        ({ name }) => keys.filter((key) => key === nameKey(name)).length > 1,
      )
      .map(
        ({ id }) =>
          ({ reason: "duplicate-player-name", playerId: id }) as const,
      ),
  ];
}

export function isValidStartingLife(life: number): boolean {
  return isWholeNumber(life) && life >= 1;
}

function isEmptyName(name: string): boolean {
  return normalizeName(name) === "";
}

/** Two names with the same key count as the same name. */
export function nameKey(name: string): string {
  // Not toLocaleLowerCase: its result depends on the language of the phone.
  return normalizeName(name).toLowerCase();
}
