// Drawn here, because the characters ⚔ and ☠ look different on every phone, or
// become a picture with its own colours. The text beside an icon, or the label
// of its button, says what it means.

/** Commander damage. */
export function SwordsIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M4 4l12 12M20 4L8 16M13.5 18.5l5-5M5.5 13.5l5 5M17 17l3 3M7 17l-3 3"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.5"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Poison counters. */
export function SkullIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 2a9 9 0 0 0-9 9c0 3.2 1.6 5.6 4 7v3h10v-3c2.4-1.4 4-3.8 4-7a9 9 0 0 0-9-9zM8.5 9.5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zm7 0a2 2 0 1 1 0 4 2 2 0 0 1 0-4z"
        fill="currentColor"
        fillRule="evenodd"
      />
    </svg>
  );
}
