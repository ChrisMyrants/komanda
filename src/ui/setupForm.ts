import { DEFAULT_STARTING_LIFE } from "../game/createGame";
import { isValidStartingLife } from "../game/findSetupProblems";
import type { Commander, Game, Player } from "../game/game";
import { normalizeName } from "../game/normalizeName";
import { createId } from "./createId";

/**
 * Everything typed on the setup screen. The functions below never change a
 * form: they return a new one, which is how React notices the difference.
 */
export interface SetupForm {
  /** Text, not a number, so that a half-typed or wrong value is not lost. */
  readonly startingLife: string;
  readonly players: readonly Player[];
  /** Undefined until someone is chosen: decision 34 in docs/architecture.md. */
  readonly firstPlayerId: string | undefined;
}

const PLAYERS_AT_THE_START = 4;

export function createEmptyForm(): SetupForm {
  return {
    startingLife: String(DEFAULT_STARTING_LIFE),
    players: Array.from({ length: PLAYERS_AT_THE_START }, emptyPlayer),
    firstPlayerId: undefined,
  };
}

/**
 * The players of the last game, ready for the next one. Their IDs are new, because a
 * person is recognised by the name: decision 21 in docs/architecture.md. Who goes first
 * is chosen again for every game: decision 34.
 */
export function createFormFromGame(game: Game): SetupForm {
  const players = game.players.map(({ name, commanders }) => ({
    id: createId(),
    name,
    commanders: commanders.map(({ name }) => ({ id: createId(), name })),
  }));
  return {
    startingLife: String(game.startingLife),
    players,
    firstPlayerId: undefined,
  };
}

function emptyPlayer(): Player {
  return { id: createId(), name: "", commanders: [emptyCommander()] };
}

export function emptyCommander(): Commander {
  return { id: createId(), name: "" };
}

export function addPlayer(form: SetupForm): SetupForm {
  return { ...form, players: [...form.players, emptyPlayer()] };
}

/** Whether removing this player would lose something that can be seen. */
export function hasTypedText({ name, commanders }: Player): boolean {
  return [name, ...commanders.map((commander) => commander.name)].some(
    (text) => normalizeName(text) !== "",
  );
}

/** Nobody is chosen any more when the player who goes first is removed. */
export function removePlayer(form: SetupForm, playerId: string): SetupForm {
  const players = form.players.filter(({ id }) => id !== playerId);
  const firstPlayerId =
    form.firstPlayerId === playerId ? undefined : form.firstPlayerId;
  return { ...form, players, firstPlayerId };
}

/** Replaces the player who has the same ID. */
export function changePlayer(form: SetupForm, changed: Player): SetupForm {
  return {
    ...form,
    players: form.players.map((player) =>
      player.id === changed.id ? changed : player,
    ),
  };
}

export function chooseRandomFirstPlayer(form: SetupForm): SetupForm {
  const index = Math.floor(Math.random() * form.players.length);
  return { ...form, firstPlayerId: form.players[index].id };
}

/**
 * Reads typed text as a number. Anything but digits gives NaN, "not a number",
 * which the game logic refuses. `Number` alone would read "" as 0 and "1e3" as
 * 1000.
 */
export function readWholeNumber(text: string): number {
  return /^\d+$/.test(text.trim()) ? Number(text) : NaN;
}

/** Adds 1. Text that is not a number goes back to the default. */
export function raiseStartingLife(text: string): string {
  const life = readWholeNumber(text) + 1;
  return String(isValidStartingLife(life) ? life : DEFAULT_STARTING_LIFE);
}

/** Takes 1 away, or returns undefined when the life cannot be lower. */
export function lowerStartingLife(text: string): string | undefined {
  const life = readWholeNumber(text) - 1;
  return isValidStartingLife(life) ? String(life) : undefined;
}
