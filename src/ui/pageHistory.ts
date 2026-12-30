/**
 * Makes the back button of the phone work on the pages of the past games. This is the
 * only file that uses the History API.
 *
 * The browser keeps a list of the pages people came through, and the back button goes
 * through that list. The list of past games and the details of a game each add a step to
 * it. The setup screen and the game are the step where the app was opened, so there the
 * back button leaves the app, as it always did.
 *
 * The address never changes: these pages exist only on this phone, so an address of
 * their own would not work for anyone else.
 */

/** Without an ID it is the list, with one the details of that game. */
export interface PastGamesPlace {
  readonly gameId?: string;
}

/** The place of the current step, or undefined on the setup screen and in a game. */
export function readPlace(): PastGamesPlace | undefined {
  const state = history.state as { pastGames?: PastGamesPlace } | null;
  return state?.pastGames;
}

/** Adds a step. The caller shows the page. */
export function addStep(place: PastGamesPlace) {
  history.pushState({ pastGames: place }, "");
  // The app puts the list back where it was, so the browser must not try as well.
  history.scrollRestoration = "manual";
}

/** The same as the back button of the phone. The page changes a moment later. */
export function goBack() {
  move(-1);
}

/** Goes back to the step where the app was opened. */
export function leavePastGames() {
  const place = readPlace();
  if (place) move(place.gameId === undefined ? -1 : -2);
}

let isMoving = false;

/** The browser needs a moment. A second call before that would go too far. */
function move(steps: number) {
  if (isMoving) return;
  isMoving = true;
  window.addEventListener("popstate", () => (isMoving = false), {
    once: true,
    // Before the listeners of onMove, which may want to move again.
    capture: true,
  });
  history.go(steps);
}

/** Calls the listener after every step back or forward. Returns how to stop that. */
export function onMove(listener: () => void): () => void {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}
