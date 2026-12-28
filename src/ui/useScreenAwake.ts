import { useEffect } from "react";

/**
 * Asks the browser to keep the screen on while the component is on the page.
 * This is only a help: over plain http it does not exist, and with a low battery
 * the browser can refuse. The game then works the same.
 */
export function useScreenAwake() {
  useEffect(() => {
    // TypeScript believes that it always exists.
    const wakeLock = navigator.wakeLock as WakeLock | undefined;
    if (!wakeLock) return;

    let lock: WakeLockSentinel | undefined;
    let hasLeft = false;

    async function keepAwake() {
      // The browser releases the lock when the app goes to the background, so
      // this runs again when the app comes back.
      if (document.visibilityState !== "visible") return;
      try {
        const newLock = await wakeLock?.request("screen");
        // The answer can come after the game was left.
        if (hasLeft) await newLock?.release();
        else lock = newLock;
      } catch {
        // Refused. There is nothing to do, and nothing worth saying.
      }
    }

    void keepAwake();
    document.addEventListener("visibilitychange", keepAwake);
    return () => {
      hasLeft = true;
      document.removeEventListener("visibilitychange", keepAwake);
      lock?.release().catch(() => {});
    };
  }, []);
}
