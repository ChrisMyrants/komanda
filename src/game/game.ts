/**
 * The shape of a game. It holds only plain data (text, numbers, lists and
 * objects), so it stays the same after being turned into JSON and back.
 */

export interface Commander {
  readonly id: string;
  readonly name: string;
}

export interface Player {
  readonly id: string;
  readonly name: string;
  readonly commanders: readonly Commander[];
}

/**
 * A moment, in milliseconds since 1970, as `Date.now()` returns it.
 * A plain number survives JSON and has no time zone to get wrong.
 */
export type Time = number;

/** What every type of event has. */
interface EventBase {
  readonly id: string;
  readonly time: Time;
}

export interface LifeChangeEvent extends EventBase {
  readonly type: "life-change";
  readonly playerId: string;
  /** Negative when the player loses life. */
  readonly amount: number;
}

/** Combat damage from one commander. It also lowers the player's life. */
export interface CommanderDamageEvent extends EventBase {
  readonly type: "commander-damage";
  /** The commander that deals the damage. */
  readonly commanderId: string;
  /** The player who takes it, who can also be the commander's own player. */
  readonly playerId: string;
  /** Always 1 or more. */
  readonly amount: number;
}

/** Poison counters given to a player, or removed. They never change life. */
export interface PoisonChangeEvent extends EventBase {
  readonly type: "poison-change";
  readonly playerId: string;
  /** Negative when counters are removed. */
  readonly amount: number;
}

/** Someone confirmed that the player lost. */
export interface EliminationEvent extends EventBase {
  readonly type: "elimination";
  readonly playerId: string;
}

/** The player gave up. */
export interface ConcessionEvent extends EventBase {
  readonly type: "concession";
  readonly playerId: string;
}

interface GameEndEventBase extends EventBase {
  readonly type: "game-end";
}

export interface WinEvent extends GameEndEventBase {
  readonly result: "win";
  readonly winnerId: string;
}

/** Has no field for a winner, so a draw can never have one. */
export interface DrawEvent extends GameEndEventBase {
  readonly result: "draw";
}

/** The end of the game. `result` tells a win from a draw. */
export type GameEndEvent = WinEvent | DrawEvent;

/** The events that happen to one player. */
export type PlayerEvent =
  | LifeChangeEvent
  | CommanderDamageEvent
  | PoisonChangeEvent
  | EliminationEvent
  | ConcessionEvent;

/**
 * Everything that can happen in a game. `type` tells the events apart: after
 * checking it, TypeScript knows which fields the event has.
 */
export type GameEvent = PlayerEvent | GameEndEvent;

/**
 * Totals, such as the current life, are not here. The `calculate...` functions
 * work them out from the events.
 */
export interface Game {
  readonly id: string;
  readonly startedAt: Time;
  readonly startingLife: number;
  readonly players: readonly Player[];
  readonly firstPlayerId: string;
  readonly events: readonly GameEvent[];
}
