import { useRef, useState } from "react";
import type { GameStorage } from "../storage/gameStorage";
import {
  describeCopy,
  describeImport,
  exportFailedMessage,
  type CopyMessage,
} from "./copyMessages";
import { downloadFile } from "./downloadFile";

export type Copies = ReturnType<typeof useCopies>;

interface CopyState {
  readonly busyWith?: "saving" | "loading";
  /** What came out of the last one. */
  readonly message?: CopyMessage;
}

/** Saves a copy of all games in a file, and loads one. Only one at a time. */
export function useCopies(storage: GameStorage) {
  const [state, setState] = useState<CopyState>({});
  /** Counts the files that may have added games, so that the list is loaded again. */
  const [loadCount, setLoadCount] = useState(0);
  // A ref, because a second quick tap can come before the state has changed.
  const isBusy = useRef(false);

  async function run(
    busyWith: "saving" | "loading",
    work: () => Promise<CopyMessage>,
  ) {
    if (isBusy.current) return;
    isBusy.current = true;
    setState({ busyWith });
    const message = await work();
    isBusy.current = false;
    setState({ message });
  }

  async function save(): Promise<CopyMessage> {
    try {
      const copy = await storage.exportGames();
      // Another tab may have deleted the last game.
      if (copy.gameCount > 0) downloadFile(copy.file);
      return describeCopy(copy);
    } catch {
      return exportFailedMessage;
    }
  }

  async function load(file: File): Promise<CopyMessage> {
    const result = await storage.importGames(file);
    if (result.type === "loaded" || result.type === "unknown") {
      setLoadCount((count) => count + 1);
    }
    return describeImport(result);
  }

  return {
    ...state,
    loadCount,
    save: () => void run("saving", save),
    load: (file: File) => void run("loading", () => load(file)),
    forgetMessage: () => setState(({ busyWith }) => ({ busyWith })),
  };
}
