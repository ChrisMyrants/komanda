import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { indexedDbStorage } from "./storage/indexedDbStorage";
import { App } from "./ui/App";
import "./ui/styles.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("index.html has no element with the id 'root'");
}

createRoot(root).render(
  <StrictMode>
    <App storage={indexedDbStorage} />
  </StrictMode>,
);

// Not in development, where a stored version would hide the changes. After "load", so that
// it takes nothing from the first page.
if (import.meta.env.PROD) {
  window.addEventListener("load", () => void prepareForOffline());
}

/** Starts src/serviceWorker.ts, which stores the app on the device. */
async function prepareForOffline() {
  try {
    const registration = await navigator.serviceWorker.register("sw.js");
    // Looks for a new version now. By itself the browser may do that later.
    if (registration.active) await registration.update();
    // Lets it look for stored files that have disappeared. The content does not matter.
    registration.active?.postMessage("loaded");
  } catch {
    // The browser cannot do it, or there is no connection. The app works the same.
  }
}
