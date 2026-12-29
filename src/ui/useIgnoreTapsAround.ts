import { useLayoutEffect } from "react";
import { ignoreTapsForAMoment } from "./ignoreTaps";

/**
 * For a question that no tap opens: it appears by itself, while other people may
 * be tapping. Ignores taps for a moment when it comes and when it goes.
 */
export function useIgnoreTapsAround() {
  useLayoutEffect(() => {
    ignoreTapsForAMoment();
    return ignoreTapsForAMoment;
  }, []);
}
