import { TapButton } from "./TapButton";

interface NoticeProps {
  message: string;
  button?: { words: string; onTap: () => void };
}

/**
 * Says that something went wrong with saving. It is a part of the page, not a dialog:
 * it covers nothing and takes no focus, so nobody loses a tap. A screen reader reads
 * an "alert" aloud when it appears.
 */
export function Notice({ message, button }: NoticeProps) {
  return (
    <div role="alert" className="notice line">
      <p>{message}</p>
      {button && <TapButton onTap={button.onTap}>{button.words}</TapButton>}
    </div>
  );
}
