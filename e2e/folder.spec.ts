import { expect, test } from "@playwright/test";
import { preview } from "vite";
import { expectLife, FOUR, tapTimes } from "./gamePage";
import { button, expectStarted, fillPlayers, lookAtPage } from "./setupPage";

// GitHub Pages serves the app in a folder, and the other tests use the root. This
// serves the same dist/ in /komanda/, from a second server that only this test needs.
test("works in a folder, and asks for no file outside it", async ({ page }) => {
  const server = await preview({ base: "/komanda/", preview: { port: 4174 } });
  try {
    const folder = server.resolvedUrls!.local[0];
    expect(new URL(folder).pathname).toBe("/komanda/");

    const inside: string[] = [];
    const outside: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      // "data:" addresses, such as the empty icon, are not files.
      if (url.startsWith("data:")) return;
      (url.startsWith(folder) ? inside : outside).push(url);
    });

    await page.goto(folder);
    expect(outside).toEqual([]);
    // The page, its script and its styles: proof that the list above sees files.
    expect(inside.length).toBeGreaterThanOrEqual(3);

    // Play a little, in case a screen asks for a file only when it opens.
    await fillPlayers(page, FOUR);
    await button(page, "Start game").tap();
    await expectStarted(page, FOUR);
    await lookAtPage(page);
    await tapTimes(page, "Anna loses 1", 1);
    await expectLife(page, "Anna", 39);
    expect(outside).toEqual([]);
  } finally {
    await server.close();
  }
});
