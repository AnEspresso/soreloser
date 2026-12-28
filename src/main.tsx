import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { RouterProvider } from "@tanstack/react-router";
import { STORE_KEY } from "./app";
import { keepCopy } from "./lib/backup/copies";
import { makeBackup } from "./lib/backup/file";
import { browserStorage, useDevice } from "./lib/device";
import { readySound } from "./lib/ding";
import { useFitness } from "./lib/fitness/store";
import { keepUpToDate } from "./lib/update";
import { router } from "./router";
import "./styles.css";

// Load the log before the first paint, so the welcome screen never flashes by.
void useFitness.persist.rehydrate();
void keepCopy(makeBackup(useFitness.getState()));

// Two tabs share one log. Without this, the one left open would later save its old copy over the new one.
window.addEventListener("storage", (event) => {
  if (event.key === STORE_KEY) void useFitness.persist.rehydrate();
});

readySound();
keepUpToDate({
  app: () => ({
    unsaved: useDevice.getState().saveFailed || !browserStorage(),
    resting: (useFitness.getState().restUntil ?? 0) > Date.now() - 2_500,
  }),
  onSave: (saved) => void useFitness.subscribe(saved),
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
