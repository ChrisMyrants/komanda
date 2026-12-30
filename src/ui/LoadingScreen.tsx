/**
 * Shown until the app knows whether a game is open. It has no controls. The words
 * appear only after a moment (see styles.css), because loading is usually so quick
 * that they would only flash.
 */
export function LoadingScreen() {
  return (
    <main className="loading">
      <p role="status">Loading…</p>
    </main>
  );
}
