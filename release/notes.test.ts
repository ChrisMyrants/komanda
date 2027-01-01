import { expect, test } from "vitest";
import notes from "../docs/release-notes.md?raw";
import { version } from "../package.json";
import { readReleaseNotes } from "../src/ui/releaseNotes.ts";
import { writeNotes } from "./notes.ts";

/** The releases that were made by hand, as GitHub gave them on 1 January 2027. */
const ON_GITHUB = {
  "1.0.0": [
    "The first version of komanda: a life counter and match tracker for Commander games, on one phone in the middle of the table.",
    "",
    "- **Set up a game** for 2 to 6 players with one or two commanders each. Names and commanders used before are suggested.",
    "- **Keep score** of life, commander damage and poison, with undo and a full history.",
    "- **You decide who is out.** At 0 life, 21 combat damage from one commander or 10 poison, the app only asks. A player can also concede, and undo brings them back.",
    "- **Close it at any time.** Every change is saved on the phone, and the game goes on where it was.",
    "- **Look back** at past games with their final standings and notes, and at the win rates of players and commanders.",
    "- **Use it without a connection,** and put it on the home screen like an app.",
    '- **Keep a backup:** "Save a copy" puts all games in a file, and "Load a copy" brings them back.',
    "",
    "Good to know: games exist only on the phone where they were played, and on an iPhone the app on the home screen does not see the games saved in Safari. A copy moves them.",
    "",
  ].join("\n"),
  "1.1.0": [
    "You can now see which version of komanda you are using, and what each version brought.",
    "",
    '- **The version** is at the bottom of the "New game" screen, below the note about Wizards.',
    "- **Release notes:** tap the version to read what is new in it and in the versions before. This also works without a connection.",
    "- **Fixed:** right after reloading the app, the first tap was sometimes ignored.",
    "",
  ].join("\n"),
};

test.each(Object.entries(ON_GITHUB))(
  "the notes of %s are the same as on GitHub",
  (wanted, text) => {
    const release = readReleaseNotes(notes, version).find(
      ({ version }) => version === wanted,
    )!;
    expect(writeNotes(release)).toBe(text);
  },
);

test("only the notes of this version, with every text on one line", () => {
  const file = [
    "# Release notes",
    "",
    "Introduction.",
    "",
    "## 1.1.0",
    "",
    "One **bold",
    "word**, and",
    "more.",
    "- First",
    "  goes on",
    "- **Second**",
    "",
    "Last.",
    "",
    "## 1.0.0",
    "",
    "Old.",
  ].join("\n");
  expect(writeNotes(readReleaseNotes(file, "1.1.0")[0])).toBe(
    "One **bold word**, and more.\n\n- First goes on\n- **Second**\n\nLast.\n",
  );
});
