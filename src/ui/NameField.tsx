import { useId, type ReactNode } from "react";
import { ErrorMessage } from "./ErrorMessage";

const MAX_NAME_LENGTH = 30;

interface NameFieldProps {
  /** Read by screen readers. The placeholder is the short version we can see. */
  label: string;
  placeholder: string;
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
  /** Buttons to show on the same line. */
  children?: ReactNode;
}

/** A text field for a name, with buttons beside it and its problem below. */
export function NameField({
  label,
  placeholder,
  value,
  error,
  onChange,
  children,
}: NameFieldProps) {
  const errorId = useId();

  return (
    <div>
      <div className="line">
        <input
          aria-label={label}
          aria-invalid={error !== undefined}
          aria-describedby={error && errorId}
          placeholder={placeholder}
          value={value}
          onChange={(event) => onChange(event.target.value)}
          maxLength={MAX_NAME_LENGTH}
          // Names are not words to correct, nor data of the phone's owner to fill in.
          autoComplete="off"
          autoCapitalize="words"
          spellCheck={false}
        />
        {children}
      </div>
      <ErrorMessage id={errorId} message={error} />
    </div>
  );
}
