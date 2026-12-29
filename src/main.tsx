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
