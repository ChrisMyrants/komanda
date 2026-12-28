import { useEffect, useState } from "react";
import type { EliminationSuggestion } from "../game/calculateEliminationSuggestions";
import type { Game } from "../game/game";
import { createId } from "./createId";
import {
  addAllTaps,
  addFinishedTaps,
  endGame,
  goOut,
  keepPlaying,
  putWinnerAside,
  startGameState,
  tap,
  undo,
  type OutEvent,
} from "./gameState";
import { finishTime, TAP_WAIT_MS, type TapEvent } from "./tapGroups";

/**
 * Keeps the state of a game, from its start until people leave it. The rules for changing it are in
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

  function addTap(newTap: TapEvent) {
    setState((state) => tap(state, newTap));
  }

  // The events below are made here, not inside setState: React may run that
  // function twice.
  return {
    state,
    changeLife(playerId: string, amount: number) {
      addTap({ type: "life-change", ...newIdAndTime(), playerId, amount });
    },
    addDamage(playerId: string, commanderId: string) {
      addTap({
        type: "commander-damage",
        ...newIdAndTime(),
        playerId,
        commanderId,
        amount: 1,
      });
    },
    changePoison(playerId: string, amount: number) {
      addTap({ type: "poison-change", ...newIdAndTime(), playerId, amount });
    },
    goOut(playerId: string, type: OutEvent["type"]) {
      const event = { type, ...newIdAndTime(), playerId };
      setState((state) => goOut(state, event));
    },
    keepPlaying(suggestion: EliminationSuggestion) {
      setState((state) => keepPlaying(state, suggestion));
    },
    putWinnerAside: () => setState(putWinnerAside),
    endWithWinner(winnerId: string) {
      const event = {
        type: "game-end",
        ...newIdAndTime(),
        result: "win",
        winnerId,
      } as const;
      setState((state) => endGame(state, event));
    },
    endWithDraw() {
      const event = {
        type: "game-end",
        ...newIdAndTime(),
        result: "draw",
      } as const;
      setState((state) => endGame(state, event));
    },
    addAllTaps: () => setState(addAllTaps),
    undo: () => setState(undo),
  };
}

export type GameActions = ReturnType<typeof useGameState>;

function newIdAndTime() {
  return { id: createId(), time: Date.now() };
}
