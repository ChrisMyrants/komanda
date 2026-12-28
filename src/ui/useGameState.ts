import { useEffect, useState } from "react";
import type { Game } from "../game/game";
import { createId } from "./createId";
import {
  addAllTaps,
  addFinishedTaps,
  startGameState,
  tapLife,
  undo,
} from "./gameState";
import { finishTime, TAP_WAIT_MS } from "./tapGroups";

/**
 * Keeps the state of a running game. The rules for changing it are in
 * gameState.ts. This hook adds what they may not use: the clock, a timer and
 * random IDs.
 */
export function useGameState(startedGame: Game) {
  const [state, setState] = useState(() => startGameState(startedGame));
  const { waitingTaps } = state;

  // One timer, for the group that is finished first. After every change React
  // stops it and starts a new one. If the phone was locked the timer comes late,
  // but the taps are part of the state, so none is lost.
  useEffect(() => {
    if (waitingTaps.length === 0) return;
    const time = finishTime(waitingTaps[0]);
    // Never longer than one wait, even if the clock of the phone is set back.
    const wait = Math.min(time - Date.now(), TAP_WAIT_MS);
    const timer = setTimeout(
      () => setState((state) => addFinishedTaps(state, time)),
      wait,
    );
    return () => clearTimeout(timer);
  }, [waitingTaps]);

  return {
    state,
    changeLife(playerId: string, amount: number) {
      // Made here, not inside setState: React may run that function twice.
      const tap = { id: createId(), playerId, amount, time: Date.now() };
      setState((state) => tapLife(state, tap));
    },
    addAllTaps: () => setState(addAllTaps),
    undo: () => setState(undo),
  };
}
