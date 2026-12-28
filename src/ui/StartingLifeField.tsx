import { useId } from "react";
import { ErrorMessage } from "./ErrorMessage";
import { lowerStartingLife, raiseStartingLife } from "./setupForm";

interface StartingLifeFieldProps {
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
}

export function StartingLifeField({
  value,
  error,
  onChange,
}: StartingLifeFieldProps) {
  const inputId = useId();
  const errorId = useId();
  const lower = lowerStartingLife(value);

  return (
    <div className="starting-life">
      <div className="line">
        <label htmlFor={inputId}>Starting life</label>
        <button
          type="button"
          className="sign"
          aria-label="Lower starting life"
          disabled={lower === undefined}
          onClick={() => lower !== undefined && onChange(lower)}
        >
          −
        </button>
        {/* Not type="number": it hides wrong text from the app, and scrolling
            can change it. inputMode is what opens the numeric keyboard. */}
        <input
          id={inputId}
          type="text"
          inputMode="numeric"
          aria-invalid={error !== undefined}
          aria-describedby={error && errorId}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={6}
          autoComplete="off"
        />
        <button
          type="button"
          className="sign"
          aria-label="Raise starting life"
          onClick={() => onChange(raiseStartingLife(value))}
        >
          +
        </button>
      </div>
      <ErrorMessage id={errorId} message={error} />
    </div>
  );
}
