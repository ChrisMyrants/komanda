import { useId } from "react";
import { ModalDialog } from "./ModalDialog";
import { TapButton } from "./TapButton";

interface QuestionProps {
  question: string;
  /** What happens after a yes. */
  explanation: string;
  yes: string;
  no: string;
  onYes: () => void;
  /** Also called when the question is closed without an answer. */
  onNo: () => void;
}

/** Asks for confirmation before something is lost. */
export function Question({
  question,
  explanation,
  yes,
  no,
  onYes,
  onNo,
}: QuestionProps) {
  const titleId = useId();

  return (
    <ModalDialog titleId={titleId} className="question" onClose={onNo}>
      <h2 id={titleId}>{question}</h2>
      <p>{explanation}</p>
      {/* "No" comes first, because the first button gets the focus. */}
      <div className="line equal">
        <TapButton onTap={onNo}>{no}</TapButton>
        <TapButton className="main-action" onTap={onYes}>
          {yes}
        </TapButton>
      </div>
    </ModalDialog>
  );
}
