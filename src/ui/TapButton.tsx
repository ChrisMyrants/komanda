import { useRef, type ComponentProps, type PointerEvent } from "react";
import { hasPageChangedSince } from "./ignoreTaps";

/** A finger that moves further than this slides or scrolls. It is not a tap. */
const MAX_SLIDE_PX = 15;

/** How long after a finger is lifted its own "click" can still arrive. */
const LATE_CLICK_MS = 1000;

interface TapButtonProps extends Omit<ComponentProps<"button">, "onClick"> {
  onTap: () => void;
}

/**
 * When a tap replaces the page, its "touchend" goes to a button that is no longer
 * there, so ignoreTaps.ts cannot see it. The browser would then click on whatever
 * is in that place now, and take the focus away from the new page.
 */
function keepFocusOfNewPage(event: TouchEvent) {
  const button = event.currentTarget as HTMLButtonElement;
  if (!button.isConnected && event.cancelable) event.preventDefault();
}

/**
 * A button that also works while another finger is on the screen. When two
 * fingers overlap, the browser sends no "click" for either of them, but it does
 * send "pointerup" for each. So fingers and pens act on "pointerup", and the
 * mouse, the keyboard and screen readers on "click".
 */
export function TapButton({ onTap, ...props }: TapButtonProps) {
  // Where and when each finger went down: two can be on the same button.
  const fingers = useRef(
    new Map<number, { x: number; y: number; time: number }>(),
  );
  const liftedAt = useRef(-Infinity);

  function handlePointerUp(event: PointerEvent<HTMLButtonElement>) {
    const start = fingers.current.get(event.pointerId);
    fingers.current.delete(event.pointerId);
    if (event.pointerType === "mouse") return;
    liftedAt.current = event.timeStamp;

    // Browsers send this event to a disabled button too, unlike a "click".
    const button = event.currentTarget;
    if (!start || button.disabled) return;
    const slide = Math.hypot(event.clientX - start.x, event.clientY - start.y);
    if (slide > MAX_SLIDE_PX || hasPageChangedSince(start.time)) return;

    // The browser would move the focus only later, with the "click". A dialog
    // opened by this tap must already know where to give the focus back.
    button.focus({ preventScroll: true });
    button.addEventListener("touchend", keepFocusOfNewPage, { passive: false });
    onTap();
  }

  return (
    <button
      type="button"
      {...props}
      onPointerDown={({ pointerId, clientX, clientY, timeStamp }) =>
        fingers.current.set(pointerId, {
          x: clientX,
          y: clientY,
          time: timeStamp,
        })
      }
      onPointerUp={handlePointerUp}
      // The finger scrolls or zooms.
      onPointerCancel={({ pointerId }) => fingers.current.delete(pointerId)}
      onClick={(event) => {
        // The "click" of a finger or a pen that has already been handled. A
        // click made with the keyboard has a detail of 0, and always counts.
        const isLate = event.timeStamp - liftedAt.current < LATE_CLICK_MS;
        if (event.detail !== 0 && isLate) return;
        onTap();
      }}
    />
  );
}
