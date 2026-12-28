import { describeEvent } from "./eventWords";
import type { GameState } from "./gameState";

/** Says what undo took back, or who has just gone out. */
export function LastChange({
  state: { game, undoneEvent, outEvent },
}: {
  state: GameState;
}) {
  return (
    <p role="status" className="last-change">
      {/* The key makes a new text of every undo, so that a screen reader also
          reads the second of two equal ones. */}
      {undoneEvent && (
        <span key={undoneEvent.id}>
          Undone: {describeEvent(game, undoneEvent)}
        </span>
      )}
      {outEvent && (
        <span key={outEvent.id}>{describeEvent(game, outEvent)}</span>
      )}
    </p>
  );
}
