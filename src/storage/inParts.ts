/** More games than fit on a screen, but quick to check, also on a slow phone. */
export const GAMES_PER_PART = 20;

/**
 * Gives the items in parts, with a short break after each one. In the break the browser
 * can draw the page and handle taps, so long work does not make the page hang.
 */
export async function* inParts<Item>(
  items: readonly Item[],
): AsyncGenerator<readonly Item[]> {
  for (let i = 0; i < items.length; i += GAMES_PER_PART) {
    yield items.slice(i, i + GAMES_PER_PART);
    await new Promise((resolve) => setTimeout(resolve));
  }
}
