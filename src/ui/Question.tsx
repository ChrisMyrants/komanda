import { useId, type ReactNode } from "react";
import { ModalDialog } from "./ModalDialog";
import { TapButton } from "./TapButton";

interface QuestionProps {
  question: string;
  /** What happens after a yes, or why the question is asked. */
  explanation: ReactNode;
  yes: string;
  no: string;
  onYes: () => void;
  /** Also called when the question is closed without an answer. */
  onNo: () => void;
  /** A third answer, away from the other two. */
  other?: { answer: string; onTap: () => void };
}

/** Asks for confirmation. */
export function Question({
  question,
  explanation,
  yes,
  no,
  onYes,
  onNo,
  other,
}: QuestionProps) {
  const titleId = useId();
  const explanationId = useId();

  return (
    <ModalDialog
      titleId={titleId}
      descriptionId={explanationId}
      className="question"
      onClose={onNo}
    >
      <h2 id={titleId}>{question}</h2>
      <div id={explanationId} className="explanation">
        {explanation}
      </div>
      {/* "No" comes first, because the first button gets the focus. */}
      <div className="line equal">
        <TapButton onTap={onNo}>{no}</TapButton>
        <TapButton className="main-action" onTap={onYes}>
          {yes}
        </TapButton>
      </div>
      {other && (
        <div className="line equal other-answer">
          <TapButton onTap={other.onTap}>{other.answer}</TapButton>
        </div>
      )}
    </ModalDialog>
  );
}
