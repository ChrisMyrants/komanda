interface LifeButtonProps {
  label: string;
  sign: "−" | "+";
  onTap: () => void;
}

/** One half of a player's area. */
export function LifeButton({ label, sign, onTap }: LifeButtonProps) {
  return (
    <button
      type="button"
      className={`half ${sign === "−" ? "minus" : "plus"}`}
      aria-label={label}
      // Fingers. When two people tap at the same time, the browser sends no
      // "click" for either of them, but it does send "pointerup" for each. It
      // sends "pointercancel" instead when the finger scrolls or zooms.
      onPointerUp={(event) => {
        if (event.pointerType !== "mouse") onTap();
      }}
      // Stops the "click" that follows a single finger, which would count twice.
      onTouchEnd={(event) => {
        if (event.cancelable) event.preventDefault();
      }}
      // The mouse, the keyboard and screen readers.
      onClick={onTap}
    >
      {sign}
    </button>
  );
}
