const PAUSE_MS = 500;

let pausedAt = -Infinity;

/**
 * Ignores taps for half a second. Call it whenever the page jumps or changes
 * under the finger: the second tap of a quick double tap would otherwise press
 * whatever control has just moved there, such as "Remove player".
 *
 * Call it where the tap is handled, not in an effect: effects also run when the
 * app opens, and twice in development. Only something that appears without a tap,
 * such as OutQuestion, needs an effect: useIgnoreTapsAround.
 *
 * It stops "click" and "pointerup", so a control must act on one of these, not on
 * "pointerdown". Scrolling and zooming still work, because the browser starts
 * them before the finger is lifted.
 */
export function ignoreTapsForAMoment() {
  pausedAt = performance.now();
  // On the window and in the capture phase, to come before React. Adding the
  // same listener again changes nothing, and it never has to be removed, because
  // it compares times: no timer or render is needed to make taps work again.
  window.addEventListener("click", ignoreEarlyTap, { capture: true });
  window.addEventListener("pointerup", ignoreEarlyTap, { capture: true });
  // These two move the focus, which must stay where the page has put it. A
  // finger on a disabled button sends no "mousedown", only "touchend".
  window.addEventListener("mousedown", ignoreEarlyTap, { capture: true });
  window.addEventListener("touchend", ignoreEarlyTap, {
    capture: true,
    passive: false,
  });
}

/**
 * Whether the page has changed since a finger went down at this time. Such a
 * finger was meant for the page as it was before, however late it is lifted.
 */
export function hasPageChangedSince(time: number): boolean {
  return time < pausedAt;
}

function ignoreEarlyTap(event: MouseEvent | TouchEvent) {
  // A click made with the keyboard has a detail of 0. It is let through: it goes
  // to the control that has the focus, not to what happens to be in one place on
  // the screen, and ignoring keys would lose letters typed right after a jump.
  // The other events have no such number, and never come from the keyboard.
  if (event.type === "click" && event.detail === 0) return;
  // The time of the tap itself, which also counts if a slow phone handles it late.
  if (event.timeStamp >= pausedAt + PAUSE_MS) return;
  // The end of a scroll cannot be prevented, and trying logs a warning.
  if (event.cancelable) event.preventDefault();
  event.stopPropagation();
}
