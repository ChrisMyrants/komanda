import { expect, test } from "@playwright/test";
import { preview } from "vite";
import { endWith, expectLife, FOUR, tapTimes } from "./gamePage";
import { saveCopy } from "./copiesPage";
import { openPastGames } from "./pastGamesPage";
import { button, expectStarted, fillPlayers, lookAtPage } from "./setupPage";

// The script that stores the app for offline use asks for files too.
test.use({ serviceWorkers: "allow" });

// GitHub Pages serves the app in the folder /komanda/, and another host may use the
// root. Both must work with the same dist/, so each test serves it in one of the two
// places, from a server of its own.
for (const base of ["/komanda/", "/"]) {
  test(`works under ${base}, and asks for no file outside it`, async ({
    page,
    context,
  }) => {
    const server = await preview({ base, preview: { port: 4174 } });
    try {
      const folder = server.resolvedUrls!.local[0];
      expect(new URL(folder).pathname).toBe(base);

      const inside: string[] = [];
      const outside: string[] = [];
      // Not page.on: that leaves out the requests of the script for offline use.
      context.on("request", (request) => {
        const url = request.url();
        // "data:" addresses are not files.
        if (url.startsWith("data:")) return;
        (url.startsWith(folder) ? inside : outside).push(url);
      });

      await page.goto(folder);
      expect(outside).toEqual([]);
      // The page, its script and its styles: proof that the list above sees files.
      expect(inside.length).toBeGreaterThanOrEqual(3);
      await page.evaluate(() => navigator.serviceWorker.ready);
      // Only the script for offline use asks for this one.
      expect(inside).toContain(`${folder}icon-maskable-512.png`);
      expect(outside).toEqual([]);

      // The past games are not an address of their own, also in a folder.
      await openPastGames(page);
      expect(page.url()).toBe(folder);
      await page.goBack();
      await expect(button(page, "Start game")).toBeVisible();
      expect(page.url()).toBe(folder);
      await lookAtPage(page);

      // Play a little, in case a screen asks for a file only when it opens.
      await fillPlayers(page, FOUR);
      await button(page, "Start game").tap();
      await expectStarted(page, FOUR);
      await lookAtPage(page);
      await tapTimes(page, "Anna loses 1", 1);
      await expectLife(page, "Anna", 39);
      expect(outside).toEqual([]);

      // A copy is a file that the page makes itself.
      await endWith(page, "Draw");
      await expect(button(page, "New game")).toBeVisible();
      await lookAtPage(page);
      await button(page, "New game").tap();
      await expect(button(page, "Start game")).toBeVisible();
      await lookAtPage(page);
      await openPastGames(page);
      const { text } = await saveCopy(page);
      expect(text).toContain('"name":"Anna"');
      expect(page.url()).toBe(folder);
      expect(outside).toEqual([]);
    } finally {
      await server.close();
    }
  });
}
