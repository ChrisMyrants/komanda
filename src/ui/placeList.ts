/** One suggestion always fits, however low the screen is. */
const LOWEST_LIST_PX = 44;

/** Between the field and the list, and at the edge of the screen. */
const GAP_PX = 4;

/**
 * Puts the list under its field, or above it when there is more room, and never higher
 * than the room there is. The rest of a long list scrolls inside it. CSS cannot do this
 * alone, because the keyboard of the phone covers a part of the page.
 */
export function placeList(list: HTMLElement, field: HTMLElement) {
  const { top, bottom } = field.getBoundingClientRect();
  // The part of the page that can be seen, without the keyboard.
  const view = window.visualViewport;
  const viewTop = view?.offsetTop ?? 0;
  const viewBottom = viewTop + (view?.height ?? window.innerHeight);
  // Below the end of the page the list would make the page longer, and closing the list
  // would then move everything.
  const pageBottom =
    field.closest("main")?.getBoundingClientRect().bottom ?? viewBottom;

  const above = top - viewTop - 2 * GAP_PX;
  const below = Math.min(viewBottom, pageBottom) - bottom - 2 * GAP_PX;
  const isAbove = below < list.scrollHeight && above > below;

  const room = Math.max(isAbove ? above : below, LOWEST_LIST_PX);
  list.style.maxHeight = `${room}px`;
  list.style.top = isAbove ? "auto" : `calc(100% + ${GAP_PX}px)`;
  list.style.bottom = isAbove ? `calc(100% + ${GAP_PX}px)` : "auto";
}
