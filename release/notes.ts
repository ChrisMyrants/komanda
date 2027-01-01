import type { Release, Text } from "../src/ui/releaseNotes.ts";

/**
 * The notes of one version as Markdown for GitHub. Each text is on one line, because
 * GitHub shows every break of a line in a release, and the file has breaks to be readable.
 */
export function writeNotes({ blocks }: Release): string {
  const texts = blocks.map((block) =>
    block.type === "list"
      ? block.items.map((item) => `- ${writeText(item)}`).join("\n")
      : writeText(block.text),
  );
  return `${texts.join("\n\n")}\n`;
}

function writeText(text: Text): string {
  return text
    .map(({ words, bold }) => (bold ? `**${words}**` : words))
    .join("");
}
