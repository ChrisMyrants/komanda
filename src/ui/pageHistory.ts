/**
 * Makes the back button of the phone work on the past games, the statistics and the
 * release notes. This is the only file that uses the History API.
 *
 * The browser keeps a list of the pages people came through, and the back button goes
 * through that list. The list of past games, the details of a game, the statistics and the
 * release notes each add a step to it. The setup screen and the game are the step where the
 * app was opened, so there the back button leaves the app, as it always did.
 *
 * The address never changes: these pages exist only on this phone, so an address of
 * their own would not work for anyone else.
 */

export type Place =
  /** Without an ID it is the list, with one the details of that game. */
  | { readonly type: "past-games"; readonly gameId?: string }
  | { readonly type: "statistics" }
  | { readonly type: "release-notes" };

/**
 * What the browser keeps with a step. It stays there while the app is updated, so the
 * form of what is here must not change.
 */
interface StepState {
  readonly pastGames?: { readonly gameId?: string };
  readonly statistics?: true;
  readonly releaseNotes?: true;
}

/** The place of the current step, or undefined on the setup screen and in a game. */
export function readPlace(): Place | undefined {
  const state = history.state as StepState | null;
  if (state?.pastGames) {
    return { type: "past-games", gameId: state.pastGames.gameId };
  }
  if (state?.statistics) return { type: "statistics" };
  if (state?.releaseNotes) return { type: "release-notes" };
}

/** Adds a step. The caller shows the page. */
export function addStep(place: Place) {
  history.pushState(createState(place), "");
  // The app puts the list back where it was, so the browser must not try as well.
  history.scrollRestoration = "manual";
}

function createState(place: Place): StepState {
  switch (place.type) {
    case "past-games":
      return { pastGames: { gameId: place.gameId } };
    case "statistics":
      return { statistics: true };
    case "release-notes":
      return { releaseNotes: true };
  }
}

/** The same as the back button of the phone. The page changes a moment later. */
export function goBack() {
  move(-1);
}

/** Goes back to the step where the app was opened. */
export function goToFirstStep() {
  const place = readPlace();
  if (!place) return;
  // Only the details are two steps away, because people come to them through the list.
  const isDetails = place.type === "past-games" && place.gameId !== undefined;
  move(isDetails ? -2 : -1);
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
