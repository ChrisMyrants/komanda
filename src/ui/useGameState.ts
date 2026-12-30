import { useEffect, useLayoutEffect, useState } from "react";
import type { EliminationSuggestion } from "../game/calculateEliminationSuggestions";
import { createGameSaver, type SaveProblem } from "../storage/gameSaver";
import type { GameStorage, StoredGame } from "../storage/gameStorage";
import { createId } from "./createId";
import {
  addAllTaps,
  addFinishedTaps,
  changeNote,
  endGame,
  goOut,
  keepPlaying,
  putWinnerAside,
  restoreGameState,
  tap,
  toSavedGame,
  undo,
  type OutEvent,
} from "./gameState";
import { finishTime, TAP_WAIT_MS, type TapEvent } from "./tapGroups";

/**
 * Keeps the state of a game, from its start until people leave it, and saves every
 * change. The rules for changing it are in gameState.ts. This hook adds what they
 * may not use: the clock, a timer, random IDs and the storage.
 */
export function useGameState(opened: StoredGame, storage: GameStorage) {
  const [state, setState] = useState(() => restoreGameState(opened.saved));
  const { waitingTaps } = state;

  const [saveProblem, setSaveProblem] = useState<SaveProblem | undefined>(
    // The game was loaded, but the device did not accept that this tab has it.
    opened.status === "not-taken" ? "failed" : undefined,
  );
  const [saver] = useState(() =>
    createGameSaver(storage, opened, setSaveProblem),
  );
  // A layout effect runs before the change is on the screen, so what people have
  // seen is already on its way to the device.
  useLayoutEffect(() => saver.save(toSavedGame(state)), [saver, state]);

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
    saver,
    saveProblem,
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
    changeNote(text: string) {
      setState((state) => changeNote(state, text));
    },
  };
}

export type GameActions = ReturnType<typeof useGameState>;

function newIdAndTime() {
  return { id: createId(), time: Date.now() };
}
