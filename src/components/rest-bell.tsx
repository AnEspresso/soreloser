import { useEffect } from "react";
import { dingIn } from "@/lib/ding";
import { useFitness } from "@/lib/fitness/store";

/** How long "Up" stays on screen. */
const LINGER_MS = 2_500;

/** Rings when the rest is over, on whichever screen you are, and keeps the phone from locking until then. */
export function RestBell() {
  const restUntil = useFitness((state) => state.restUntil);
  const muted = useFitness((state) => state.muted);
  const setRest = useFitness((state) => state.setRest);

  useEffect(() => {
    if (restUntil == null) return;
    const left = () => restUntil - Date.now();
    let cancel = () => {};
    const book = () => {
      cancel();
      // A rest that ended while the phone was locked isn't rung late.
      cancel = !muted && left() > 0 && document.visibilityState === "visible" ? dingIn(left()) : () => {};
    };
    let lock: WakeLockSentinel | null = null;
    let gone = false;
    const stayAwake = async () => {
      if (document.visibilityState !== "visible" || left() <= 0) return;
      try {
        const got = await navigator.wakeLock?.request("screen");
        if (gone) void got?.release();
        else lock = got ?? null;
      } catch {
        /* low battery, or a phone that can't */
      }
    };
    const back = () => {
      book();
      void stayAwake();
    };
    back();
    document.addEventListener("visibilitychange", back);
    const buzz = window.setTimeout(() => {
      if (!muted) navigator.vibrate?.(200);
    }, Math.max(0, left()));
    const clear = window.setTimeout(() => setRest(null), Math.max(0, left() + LINGER_MS));
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", back);
      window.clearTimeout(buzz);
      window.clearTimeout(clear);
      // Once it has started, let it ring out.
      if (left() > 0) cancel();
      void lock?.release();
    };
  }, [restUntil, muted, setRest]);

  return null;
}
