import { useLayoutEffect, useRef, type ReactNode } from "react";

interface ModalDialogProps {
  /** The ID of the heading, which a screen reader reads when it opens. */
  titleId: string;
  /** The ID of a text that a screen reader reads after the heading. */
  descriptionId?: string;
  className: string;
  /** Called after Escape, or the back button of an Android phone. */
  onClose: () => void;
  children: ReactNode;
}

/**
 * Covers the page until it is answered or closed. It is open for as long as it
 * is on the page, so the parent opens it by drawing it and closes it by not
 * drawing it any more.
 *
 * The browser's own <dialog> does the hard parts: it takes the focus, keeps it
 * inside, closes with Escape and gives the focus back.
 */
export function ModalDialog({
  titleId,
  descriptionId,
  className,
  onClose,
  children,
}: ModalDialogProps) {
  const dialog = useRef<HTMLDialogElement>(null);

  // A layout effect, because its cleanup runs while the dialog is still on the
  // page. Only then can the browser give the focus back.
  useLayoutEffect(() => {
    const element = dialog.current;
    element?.showModal();
    return () => element?.close();
  }, []);

  return (
    <dialog
      ref={dialog}
      className={className}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      // Escape. The parent closes the dialog at once. Left to the browser, the
      // parent would hear of it a moment too late, after the focus is back.
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      // A browser may close it without asking, after repeated tries.
      onClose={(event) => {
        // In development React closes and reopens every new dialog once, and
        // the news that it was closed arrives when it is open again.
        if (!event.currentTarget.open) onClose();
      }}
    >
      {children}
    </dialog>
  );
}
