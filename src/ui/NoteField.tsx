import { useId } from "react";
import { MAX_NOTE_LENGTH } from "../game/note";

interface NoteFieldProps {
  note: string;
  onChange: (note: string) => void;
}

/** A few words about the game. The field grows with its text. */
export function NoteField({ note, onChange }: NoteFieldProps) {
  const id = useId();
  return (
    <section className="note">
      <label htmlFor={id}>Note</label>
      {/* `data-note` is how styles.css finds out how high the text is. */}
      <div className="growing" data-note={note}>
        <textarea
          id={id}
          placeholder={`Optional, up to ${MAX_NOTE_LENGTH} characters`}
          value={note}
          onChange={(event) => onChange(event.target.value)}
          maxLength={MAX_NOTE_LENGTH}
          rows={3}
          autoComplete="off"
        />
      </div>
    </section>
  );
}
