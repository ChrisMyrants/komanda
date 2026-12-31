import { addEvent } from "../game/addEvent";
import type { EliminationSuggestion } from "../game/calculateEliminationSuggestions";
import { calculateSuggestedWinner } from "../game/calculateSuggestedWinner";
import type {
  ConcessionEvent,
  EliminationEvent,
  Game,
  GameEndEvent,
  GameEvent,
  Time,
} from "../game/game";
import { noteField, shortenNote } from "../game/note";
import { undoLastEvent } from "../game/undoLastEvent";
import type { SavedGame } from "../storage/gameStorage";
import {
  findOutQuestion,
  forgetGoneReasons,
  putReasonsAside,
  type ReasonKey,
} from "./putAside";
import { addTap, finishTime, type TapEvent } from "./tapGroups";

/** The events that take a player out of the game. */
export type OutEvent = EliminationEvent | ConcessionEvent;

/**
 * Everything that changes during a game. The functions below never change it:
 * they return a new one. They are given IDs and times, so the same input always
 * gives the same result. React relies on that: in development it runs them twice.
 */
export interface GameState {
  readonly game: Game;
  /** Groups of taps that are not in the game yet, in the order of their last tap. */
  readonly waitingTaps: readonly TapEvent[];
  /** The reasons that were answered with "Keep playing" and still apply. */
  readonly putAside: readonly ReasonKey[];
  /**
   * The player to ask "Is Anna out?" about, and why. It is kept here because it
   * stays about the same player when others reach a limit too. An open panel
   * hides it. It looks at the game itself: a waiting tap can still be a mistake.
   */
  readonly outQuestion?: EliminationSuggestion;
  /**
   * The last player in the game, to ask "Did Marco win?" about. Never there
   * together with outQuestion: the last player is not suggested to be out.
   */
  readonly winnerQuestion?: string;
  /**
   * Whether that was answered with "Keep playing", or the end of the game was
   * undone. It is forgotten when a second player is back in the game.
   */
  readonly winnerPutAside: boolean;
  /** What people wrote about the game. Only changeNote changes it, and never undo. */
  readonly note: string;
  /** What the last undo took back, until something else happens. */
  readonly undoneEvent?: GameEvent;
  /** The player who has just gone out, until something else happens. */
  readonly outEvent?: OutEvent;
}

export function startGameState(game: Game): GameState {
  return {
    game,
    waitingTaps: [],
    putAside: [],
    winnerPutAside: false,
    note: "",
  };
}

/** Goes on with a game that was saved. A question without an answer is asked again. */
export function restoreGameState(saved: SavedGame): GameState {
  const { game, putAside, winnerPutAside, note = "" } = saved;
  return changeGame(
    { ...startGameState(game), putAside, winnerPutAside, note },
    game,
  );
}

/**
 * What to save: the game as if the time of all waiting taps were over. The state
 * itself does not change, so on the screen the taps go on waiting for more.
 */
export function toSavedGame(state: GameState): SavedGame {
  const { game, putAside, winnerPutAside, note } = addAllTaps(state);
  return { game, putAside, winnerPutAside, ...noteField(note) };
}

export function tap(state: GameState, tap: TapEvent): GameState {
  // A busy phone can be late in finishing a group. A tap that comes after its
  // time must still start a new one.
  const ready = addFinishedTaps(state, tap.time);
  const waitingTaps = addTap(ready.waitingTaps, tap);

  // The game must accept the group later, so it is asked now. It refuses a tap
  // on a player whom someone else has just taken out, or poison below 0. No
  // other waiting group can change its answer.
  const group = waitingTaps.find((group) => !ready.waitingTaps.includes(group));
  if (group && !addEvent(ready.game, group).ok) return ready;

  return {
    ...ready,
    waitingTaps,
    undoneEvent: undefined,
    outEvent: undefined,
  };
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

function addToGame(state: GameState, groups: readonly TapEvent[]): GameState {
  return {
    ...groups.reduce(addGroup, state),
    waitingTaps: state.waitingTaps.filter((group) => !groups.includes(group)),
  };
}

function addGroup(state: GameState, group: TapEvent): GameState {
  const result = addEvent(state.game, group);
  // Only a mistake in our code can cause this, so there is nothing to show.
  if (!result.ok) throw new Error(`Taps refused: ${result.reason}`);
  return changeGame(state, result.game);
}

/** Every change of the game goes through here, one event at a time. */
function changeGame(state: GameState, game: Game): GameState {
  const putAside = forgetGoneReasons(state.putAside, game);
  return updateQuestions({ ...state, game, putAside });
}

function updateQuestions(state: GameState): GameState {
  const { game, putAside, outQuestion } = state;
  const winnerId = calculateSuggestedWinner(game);
  const winnerPutAside = state.winnerPutAside && winnerId !== undefined;
  return {
    ...state,
    outQuestion: findOutQuestion(game, putAside, outQuestion?.playerId),
    winnerPutAside,
    winnerQuestion: winnerPutAside ? undefined : winnerId,
  };
}

/** Adds the waiting taps first: later, the game would refuse those of a player who is out. */
export function goOut(state: GameState, event: OutEvent): GameState {
  const ready = addAllTaps(state);
  const result = addEvent(ready.game, event);
  // Already out, or the last player: a very quick second tap, before the button
  // was disabled.
  if (!result.ok) return ready;
  return {
    ...changeGame(ready, result.game),
    undoneEvent: undefined,
    outEvent: event,
  };
}

/**
 * "Keep playing": does not ask again for these reasons while they last. They are
 * the ones that were on the screen, so one that nobody has read is still asked.
 */
export function keepPlaying(
  state: GameState,
  suggestion: EliminationSuggestion,
): GameState {
  const putAside = putReasonsAside(state.putAside, suggestion);
  return updateQuestions({ ...state, putAside });
}

/** "Keep playing" after "Did Marco win?". */
export function putWinnerAside(state: GameState): GameState {
  return updateQuestions({ ...state, winnerPutAside: true });
}

/** Adds the waiting taps first: after the end, the game would refuse them. */
export function endGame(state: GameState, event: GameEndEvent): GameState {
  const ready = addAllTaps(state);
  const result = addEvent(ready.game, event);
  // Already ended: a very quick second tap, before the page changed.
  if (!result.ok) return ready;
  return {
    ...changeGame(ready, result.game),
    undoneEvent: undefined,
    outEvent: undefined,
  };
}

/** Not a change of the game, so nothing else in the state changes. */
export function changeNote(state: GameState, text: string): GameState {
  return { ...state, note: shortenNote(text) };
}

export function canUndo({ game, waitingTaps }: GameState): boolean {
  return game.events.length > 0 || waitingTaps.length > 0;
}

/** Adds the waiting taps first, so that undo takes back the latest change. */
export function undo(state: GameState): GameState {
  const ready = addAllTaps(state);
  const result = undoLastEvent(ready.game);
  // Nothing to undo: a very quick tap, before the button was disabled.
  if (!result.ok) return state;
  const undoneEvent = ready.game.events.at(-1);
  // Whoever undoes the end wants to play on, or to end the game in another way.
  const winnerPutAside =
    ready.winnerPutAside || undoneEvent?.type === "game-end";
  return {
    ...changeGame({ ...ready, winnerPutAside }, result.game),
    undoneEvent,
    outEvent: undefined,
  };
}
