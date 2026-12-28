import { TapButton } from "./TapButton";

interface LifeButtonProps {
  label: string;
  sign: "−" | "+";
  onTap: () => void;
}

/** One half of a player's area. */
export function LifeButton({ label, sign, onTap }: LifeButtonProps) {
  return (
    <TapButton
      className={`half ${sign === "−" ? "minus" : "plus"}`}
      aria-label={label}
      onTap={onTap}
    >
      {sign}
    </TapButton>
  );
}
