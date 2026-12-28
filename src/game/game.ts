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

export interface LifeChangeEvent {
  readonly type: "life-change";
  readonly id: string;
  readonly time: Time;
  readonly playerId: string;
  /** Negative when the player loses life. */
  readonly amount: number;
}

/**
 * Everything that can happen in a game. New kinds of event join this type as
 * a union, and `type` tells them apart.
 */
export type GameEvent = LifeChangeEvent;

/** Current life is not here: `calculateLife` works it out from the events. */
export interface Game {
  readonly id: string;
  readonly startedAt: Time;
  readonly startingLife: number;
  readonly players: readonly Player[];
  readonly firstPlayerId: string;
  readonly events: readonly GameEvent[];
}
