/**
 * Where everyone sits: option A in docs/design/mockup.html. Players sit in pairs
 * on the long sides of the phone. With an odd number, the last one sits at the
 * bottom. Two players sit at the top and at the bottom.
 */
export interface Seat {
  /** How far the area is turned to face its player, in degrees clockwise. */
  readonly turn: 0 | 90 | 180 | -90;
  /** Whether the area takes the whole width. */
  readonly wide: boolean;
}

export function seatOf(index: number, playerCount: number): Seat {
  if (playerCount === 2) return { turn: index === 0 ? 180 : 0, wide: true };

  const sitsAlone = playerCount % 2 === 1 && index === playerCount - 1;
  if (sitsAlone) return { turn: 0, wide: true };
  return { turn: index % 2 === 0 ? 90 : -90, wide: false };
}

/** How the rows of areas are split by the bar with the buttons. */
export function rowsAroundBar(playerCount: number) {
  const rows = playerCount === 2 ? 2 : Math.ceil(playerCount / 2);
  const above = Math.ceil(rows / 2);
  return { above, below: rows - above };
}

export function playersAboveBar(playerCount: number): number {
  return playerCount === 2 ? 1 : rowsAroundBar(playerCount).above * 2;
}
