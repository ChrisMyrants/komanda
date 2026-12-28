import { TapButton } from "./TapButton";

interface LifeButtonProps {
  label: string;
  sign: "−" | "+";
  disabled: boolean;
  onTap: () => void;
}

/** One half of a player's area. */
export function LifeButton({ label, sign, disabled, onTap }: LifeButtonProps) {
  return (
    <TapButton
      className={`half ${sign === "−" ? "minus" : "plus"}`}
      aria-label={label}
      disabled={disabled}
      onTap={onTap}
    >
      {sign}
    </TapButton>
  );
}
