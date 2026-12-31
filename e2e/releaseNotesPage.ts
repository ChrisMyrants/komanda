import { expect, type Page } from "@playwright/test";
import { title } from "./pastGamesPage";
import { button, lookAtPage } from "./setupPage";

/** The number and the text of docs/release-notes.md that belong to one build. */
interface About {
  number: string;
  notes: string;
}

/** Opens the release notes with the button that says this version. */
export async function openReleaseNotes(page: Page, { number }: About) {
  await button(page, `Version ${number}`).tap();
  await expect(title(page)).toHaveText("Release notes");
  await lookAtPage(page);
}

/** Checks all versions, in order, with every word of the file. */
export async function expectReleaseNotes(page: Page, about: About) {
  await expect(
    page.getByText(`You are using version ${about.number}.`),
  ).toBeVisible();
  const [, ...parts] = about.notes.split(/^## /m);
  const expected = parts.map((part) => {
    const [number, ...lines] = part.split("\n");
    const mark = number === about.number ? " In use" : "";
    return {
      heading: `Version ${number}${mark}`,
      // Without the signs of Markdown and the ends of the lines.
      text: withOneSpace(
        lines.map((line) => line.replace(/^- /, "")).join(" "),
      ).replaceAll("**", ""),
      items: lines.filter((line) => line.startsWith("- ")).length,
      bold: part.split("**").length >> 1,
    };
  });
  expect(expected[0].heading).toBe(`Version ${about.number} In use`);

  const shown = await page.locator("main section").evaluateAll((sections) =>
    sections.map((section) => ({
      heading: section.querySelector("h2")!.textContent,
      text: [...section.querySelectorAll("p, li")]
        .map((part) => part.textContent)
        .join(" "),
      items: section.querySelectorAll("ul > li").length,
      bold: section.querySelectorAll("strong").length,
    })),
  );
  expect(
    shown.map((part) => ({ ...part, heading: withOneSpace(part.heading) })),
  ).toEqual(expected);
}

function withOneSpace(text: string) {
  return text.replace(/\s+/g, " ").trim();
}
