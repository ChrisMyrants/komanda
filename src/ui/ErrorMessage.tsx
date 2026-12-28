interface ErrorMessageProps {
  /** The field points to this ID, so a screen reader reads both together. */
  id: string;
  message: string | undefined;
}

export function ErrorMessage({ id, message }: ErrorMessageProps) {
  if (!message) return null;
  return (
    <p className="error" id={id}>
      {message}
    </p>
  );
}
