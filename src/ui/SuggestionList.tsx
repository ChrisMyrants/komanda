import { useLayoutEffect, useRef, type RefObject } from "react";
import { placeList } from "./placeList";

interface SuggestionListProps {
  id: string;
  names: readonly string[];
  /** The one chosen with the arrow keys, if any. */
  activeName: string | undefined;
  /** What the list must not cover: the field, its buttons and its error. */
  field: RefObject<HTMLElement | null>;
  onChoose: (name: string) => void;
}

/** The ID of an option. The field points to it, so that a screen reader reads it. */
export function optionId(listId: string, index: number): string {
  return `${listId}-${index}`;
}

/**
 * The names to choose from, over the page and next to their field. The focus stays in the
 * field all the time: see NameField.
 */
export function SuggestionList({
  id,
  names,
  activeName,
  field,
  onChoose,
}: SuggestionListProps) {
  const list = useRef<HTMLUListElement>(null);

  // Before the list is seen, and again when the keyboard of the phone comes or goes.
  useLayoutEffect(() => {
    function place() {
      if (list.current && field.current) placeList(list.current, field.current);
    }
    place();
    const { visualViewport } = window;
    visualViewport?.addEventListener("resize", place);
    visualViewport?.addEventListener("scroll", place);
    window.addEventListener("scroll", place);
    return () => {
      visualViewport?.removeEventListener("resize", place);
      visualViewport?.removeEventListener("scroll", place);
      window.removeEventListener("scroll", place);
    };
  }, [names, field]);

  // Not scrollIntoView, which would also move the page.
  useLayoutEffect(() => {
    const box = list.current;
    const option = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (!box || !option) return;
    const { offsetTop, offsetHeight } = option;
    const lowest = offsetTop;
    const highest = offsetTop + offsetHeight - box.clientHeight;
    box.scrollTop = Math.min(Math.max(box.scrollTop, highest), lowest);
  }, [activeName]);

  return (
    <ul
      ref={list}
      id={id}
      className="suggestions"
      role="listbox"
      aria-label="Suggestions"
      // Otherwise a tap would take the focus from the field, and that closes the list
      // before the tap has chosen anything. A finger sends this event too, when lifted.
      onMouseDown={(event) => event.preventDefault()}
    >
      {names.map((name, index) => (
        <li
          key={name}
          id={optionId(id, index)}
          role="option"
          aria-selected={name === activeName}
          onClick={() => onChoose(name)}
        >
          {name}
        </li>
      ))}
    </ul>
  );
}
