import { useRef } from "react";
import type { Copies } from "./useCopies";

interface CopyButtonsProps {
  copies: Copies;
  /** Without games there is nothing to save. */
  canSave: boolean;
}

/**
 * Saves a copy of all games, and loads one. These are plain buttons, not TapButtons: only
 * a "click" is sure to be allowed to open the list of files in every browser.
 */
export function CopyButtons({ copies, canSave }: CopyButtonsProps) {
  const fileField = useRef<HTMLInputElement>(null);
  // Not `disabled`, because then the button would lose the focus of the keyboard.
  const isBusy = copies.busyWith !== undefined;

  function chooseFile() {
    const field = fileField.current;
    if (!field || isBusy) return;
    // Otherwise choosing the same file again would not count as a change.
    field.value = "";
    field.click();
  }

  return (
    <section className="copy" aria-label="Copy of all games">
      <p>
        Keep a copy of all games in a file, or load one from this or another
        phone. The file contains the names of the players and your notes.
      </p>
      <div className="line equal">
        {canSave && (
          <button type="button" aria-disabled={isBusy} onClick={copies.save}>
            Save a copy
          </button>
        )}
        <button type="button" aria-disabled={isBusy} onClick={chooseFile}>
          Load a copy
        </button>
      </div>
      {/* The browser's own field cannot be styled, so the button stands for it. It has
          no `accept`: some phones would then hide the file, for example when another app
          has changed its name. What is in the file decides. */}
      <input
        ref={fileField}
        type="file"
        hidden
        onChange={({ currentTarget }) => {
          const file = currentTarget.files?.[0];
          if (file) copies.load(file);
        }}
      />
    </section>
  );
}
