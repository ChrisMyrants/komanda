const PAUSE_MS = 500;

let ignoreUntil = 0;

/**
 * Ignores taps for half a second. Call it whenever the page jumps or changes
 * under the finger: the second tap of a quick double tap would otherwise press
 * whatever control has just moved there, such as "Remove player".
 *
 * Call it where the tap is handled, not in an effect: effects also run when the
 * app opens, and twice in development.
 *
 * It stops clicks, so a control that must respect it has to act on "click", not
 * on "pointerdown". Scrolling and zooming still work.
 */
export function ignoreTapsForAMoment() {
  ignoreUntil = performance.now() + PAUSE_MS;
  // On the window and in the capture phase, to come before React. Adding the
  // same listener again changes nothing, and it never has to be removed, because
  // it compares times: no timer or render is needed to make taps work again.
  window.addEventListener("click", ignoreEarlyTap, { capture: true });
  // This one moves the focus, which must stay where the page has put it.
  window.addEventListener("mousedown", ignoreEarlyTap, { capture: true });
}

function ignoreEarlyTap(event: MouseEvent) {
  // A click made with the keyboard has a detail of 0. It is let through: it goes
  // to the control that has the focus, not to what happens to be in one place on
  // the screen, and ignoring keys would lose letters typed right after a jump.
  if (event.detail === 0) return;
  // The time of the tap itself, which also counts if a slow phone handles it late.
  if (event.timeStamp >= ignoreUntil) return;
  event.preventDefault();
  event.stopPropagation();
}
