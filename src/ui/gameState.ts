import { addEvent } from "../game/addEvent";
import type { Game, GameEvent, Time } from "../game/game";
import { undoLastEvent } from "../game/undoLastEvent";
import { addTap, finishTime, type LifeTap, type TapGroup } from "./tapGroups";

/**
 * Everything that changes during a game. The functions below never change it:
 * they return a new one. They are given IDs and times, so the same input always
 * gives the same result. React relies on that: in development it runs them twice.
 */
export interface GameState {
  readonly game: Game;
  /** Taps on life that are not events yet, in the order of their last tap. */
  readonly waitingTaps: readonly TapGroup[];
  /** What the last undo took back, until life changes again. */
  readonly undoneEvent?: GameEvent;
}

export function startGameState(game: Game): GameState {
  return { game, waitingTaps: [] };
}

export function tapLife(state: GameState, tap: LifeTap): GameState {
  // A busy phone can be late in finishing a group. A tap that comes after its
  // time must still start a new one.
  const { game, waitingTaps } = addFinishedTaps(state, tap.time);
  return { game, waitingTaps: addTap(waitingTaps, tap) };
}

/** Turns the groups whose time is over into events. */
export function addFinishedTaps(state: GameState, now: Time): GameState {
  const finished = state.waitingTaps.filter(
    (group) => finishTime(group) <= now,
  );
  return finished.length > 0 ? addToGame(state, finished) : state;
}

/** Turns all the groups into events, without waiting for their time. */
export function addAllTaps(state: GameState): GameState {
  return addToGame(state, state.waitingTaps);
}

function addToGame(state: GameState, groups: readonly TapGroup[]): GameState {
  return {
    ...state,
    game: groups.reduce(addGroup, state.game),
    waitingTaps: state.waitingTaps.filter((group) => !groups.includes(group)),
  };
}

function addGroup(game: Game, group: TapGroup): Game {
  const result = addEvent(game, {
    type: "life-change",
    id: group.id,
    time: group.lastTapAt,
    playerId: group.playerId,
    amount: group.amount,
  });
  // Only a mistake in our code can cause this, so there is nothing to show.
  if (!result.ok) throw new Error(`Life change refused: ${result.reason}`);
  return result.game;
}

export function canUndo({ game, waitingTaps }: GameState): boolean {
  return game.events.length > 0 || waitingTaps.length > 0;
}

/** Adds the waiting taps first, so that undo takes back the latest change. */
export function undo(state: GameState): GameState {
  const { game } = addAllTaps(state);
  const result = undoLastEvent(game);
  // Nothing to undo: a very quick tap, before the button was disabled.
  if (!result.ok) return state;
  return {
    game: result.game,
    waitingTaps: [],
    undoneEvent: game.events.at(-1),
  };
}
