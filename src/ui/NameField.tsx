import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { ReactNode } from "react";
import { ErrorMessage } from "./ErrorMessage";
import { ignoreTapsForAMoment } from "./ignoreTaps";
import { optionId, SuggestionList } from "./SuggestionList";

const MAX_NAME_LENGTH = 30;

interface NameFieldProps {
  /** Read by screen readers. The placeholder is the short version we can see. */
  label: string;
  placeholder: string;
  value: string;
  error: string | undefined;
  /** Finds the names to offer. It is called only while they can be shown. */
  suggest: () => readonly string[];
  onChange: (value: string) => void;
  /** Buttons to show on the same line. */
  children?: ReactNode;
}

/**
 * A text field for a name, with buttons beside it and its problem below. While it has the
 * focus it offers names that were used before. This is the "combobox" pattern: the focus
 * stays in the field, and `aria-activedescendant` tells which name the arrow keys are on.
 */
export function NameField({
  label,
  placeholder,
  value,
  error,
  suggest,
  onChange,
  children,
}: NameFieldProps) {
  const errorId = useId();
  const listId = useId();
  const field = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  /** A name and not its place in the list, because the list can change. */
  const [activeName, setActiveName] = useState<string>();

  const names = isOpen ? suggest() : [];
  const activeIndex = activeName === undefined ? -1 : names.indexOf(activeName);

  function open(isOpen: boolean) {
    setIsOpen(isOpen);
    setActiveName(undefined);
  }

  function choose(name: string) {
    onChange(name);
    open(false);
  }

  function handleKey(event: KeyboardEvent) {
    // Some languages are typed with a list of their own, which uses the same keys.
    if (event.nativeEvent.isComposing) return;

    switch (event.key) {
      case "ArrowDown":
      case "ArrowUp": {
        // Opens the list again after Escape or a choice.
        const shown = isOpen ? names : suggest();
        if (shown.length === 0) return;
        setIsOpen(true);
        const isDown = event.key === "ArrowDown";
        // After the last name comes the first one, and the other way round.
        const next = isDown
          ? (activeIndex + 1) % shown.length
          : (activeIndex <= 0 ? shown.length : activeIndex) - 1;
        setActiveName(shown[next]);
        break;
      }
      case "Enter":
        if (activeIndex < 0) return;
        choose(names[activeIndex]);
        break;
      case "Escape":
        if (names.length === 0) return;
        open(false);
        break;
      default:
        return;
    }
    // The arrows would also move the cursor.
    event.preventDefault();
  }

  return (
    <div ref={field} className="name-field">
      <div className="line">
        <input
          role="combobox"
          aria-label={label}
          aria-invalid={error !== undefined}
          aria-describedby={error && errorId}
          aria-autocomplete="list"
          aria-expanded={names.length > 0}
          aria-controls={names.length > 0 ? listId : undefined}
          aria-activedescendant={
            activeIndex < 0 ? undefined : optionId(listId, activeIndex)
          }
          placeholder={placeholder}
          value={value}
          onChange={(event) => {
            onChange(event.target.value);
            open(true);
          }}
          onFocus={() => open(true)}
          onBlur={() => open(false)}
          // A tap on the field that already has the focus.
          onClick={() => setIsOpen(true)}
          onKeyDown={handleKey}
          maxLength={MAX_NAME_LENGTH}
          // Names are not words to correct, nor data of the phone's owner to fill in.
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
        />
        {children}
      </div>
      <ErrorMessage id={errorId} message={error} />
      {/* Not every screen reader says that a list has opened. */}
      <p className="only-for-screen-readers" aria-live="polite">
        {describeCount(names.length)}
      </p>
      {names.length > 0 && (
        <SuggestionList
          id={listId}
          names={names}
          activeName={activeName}
          field={field}
          onChoose={(name) => {
            choose(name);
            // The list is gone, and a second tap would press what was behind it.
            ignoreTapsForAMoment();
          }}
        />
      )}
    </div>
  );
}

function describeCount(count: number): string {
  if (count === 0) return "";
  return count === 1 ? "1 suggestion" : `${count} suggestions`;
}
