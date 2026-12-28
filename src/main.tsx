import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { STORE_KEY } from "./app";
import { keepCopy } from "./lib/backup/copies";
import { makeBackup } from "./lib/backup/file";
import { useFitness } from "./lib/fitness/store";
import { router } from "./router";
import "./styles.css";

// Load the log before the first paint, so the welcome screen never flashes by.
void useFitness.persist.rehydrate();
void keepCopy(makeBackup(useFitness.getState()));

// Two tabs share one log. Without this, the one left open would later save its old copy over the new one.
window.addEventListener("storage", (event) => {
  if (event.key === STORE_KEY) void useFitness.persist.rehydrate();
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
