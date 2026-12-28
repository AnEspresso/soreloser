/**
 * Brings in a new version by itself. The site keeps a small version.json next to the app. When it names another
 * build, the page reloads onto it as soon as that can't cost anyone anything. The log, the workout under way and the
 * sets ticked so far are saved on every change, so a reload puts them back. What isn't saved is what's waited for here.
 */

declare const __BUILD__: string;
export const BUILD: string = typeof __BUILD__ === "undefined" ? "dev" : __BUILD__;

const CHECK_EVERY_MS = 60_000;
/** Long enough that nobody is in the middle of tapping something. */
const QUIET_MS = 3_000;
/** Between two tries at the same version, in case the host still hands out the old page. */
const RETRY_MS = 5 * 60_000;
const TRIED_KEY = "soreloser-update";
const SPOT_KEY = "soreloser-spot";

export interface Moment {
  /** Changes can't be saved right now, so a reload would lose them. */
  unsaved: boolean;
  /** A sheet or a question is open. */
  dialog: boolean;
  /** Something was typed or picked that isn't saved yet. */
  draft: boolean;
  /** The keyboard is up. */
  typing: boolean;
  /** The rest timer is running. A phone only lets it beep on a page that was tapped since it loaded. */
  resting: boolean;
  /** Time since the last touch or key. */
  quietMs: number;
}

export function canReload(moment: Moment): boolean {
  return !moment.unsaved && !moment.dialog && !moment.draft && !moment.typing && !moment.resting && moment.quietMs >= QUIET_MS;
}

export interface Tried {
  build: string;
  at: number;
}

export function worthTrying(build: string, running: string, tried: Tried | null, now: number): boolean {
  if (!build || build === running) return false;
  return !tried || tried.build !== build || now - tried.at >= RETRY_MS;
}

/** The same screen on the new version. The ?v= makes the phone fetch the page instead of using the one it kept. */
export function addressFor(build: string, href: string): string {
  const url = new URL(href);
  url.searchParams.set("v", build);
  return url.href;
}

function readTried(): Tried | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(TRIED_KEY) ?? "null") as Partial<Tried> | null;
    return value && typeof value.build === "string" && typeof value.at === "number" ? { build: value.build, at: value.at } : null;
  } catch {
    return null;
  }
}

/** Scrolls back to where the page was before the reload, once it has grown long enough again. */
function backToSpot(): void {
  let hash = "";
  let y = 0;
  try {
    const spot = JSON.parse(sessionStorage.getItem(SPOT_KEY) ?? "null") as { hash?: string; y?: number } | null;
    sessionStorage.removeItem(SPOT_KEY);
    hash = spot?.hash ?? "";
    y = Number(spot?.y) || 0;
  } catch {
    return;
  }
  if (!y || hash !== window.location.hash) return;
  const until = Date.now() + 3_000;
  let touched = false;
  for (const name of ["pointerdown", "wheel", "keydown"]) window.addEventListener(name, () => (touched = true), { once: true, passive: true });
  const timer = window.setInterval(() => {
    if (touched || Date.now() > until || window.location.hash !== hash) return window.clearInterval(timer);
    if (Math.abs(window.scrollY - y) > 2 && document.documentElement.scrollHeight - window.innerHeight >= y - 2) window.scrollTo(0, y);
  }, 50);
}

interface Options {
  /** What the app itself knows about the moment. */
  app: () => { unsaved: boolean; resting: boolean };
  /** Calls back whenever something is saved. */
  onSave: (saved: () => void) => void;
  go?: (address: string) => void;
}

export function keepUpToDate({ app, onSave, go = (address) => window.location.replace(address) }: Options): void {
  if (BUILD === "dev") return;
  backToSpot();
  let waiting: string | null = null;
  let typed = false;
  let touchedAt = -Infinity;
  let checking = false;

  const moment = (): Moment => {
    const focus = document.activeElement;
    return {
      ...app(),
      dialog: document.querySelector('[role="dialog"], [role="alertdialog"]') != null,
      draft: typed || document.querySelector("[data-draft]") != null,
      typing: focus instanceof HTMLElement && focus.matches("input:not([type=checkbox]), textarea, select"),
      quietMs: Date.now() - touchedAt,
    };
  };

  const move = () => {
    if (!waiting || !worthTrying(waiting, BUILD, readTried(), Date.now()) || !canReload(moment())) return;
    try {
      sessionStorage.setItem(TRIED_KEY, JSON.stringify({ build: waiting, at: Date.now() }));
    } catch {
      // Without a note of the try, a host that keeps handing out the old page could reload forever.
      return;
    }
    try {
      sessionStorage.setItem(SPOT_KEY, JSON.stringify({ hash: window.location.hash, y: window.scrollY }));
    } catch {
      /* only a convenience */
    }
    go(addressFor(waiting, window.location.href));
  };

  const check = async () => {
    if (checking || document.visibilityState === "hidden") return;
    checking = true;
    try {
      const address = new URL("version.json", document.baseURI);
      address.searchParams.set("t", String(Date.now()));
      const answer = await fetch(address, { cache: "no-store" });
      const build = answer.ok ? ((await answer.json()) as { build?: unknown }).build : null;
      if (typeof build === "string" && build) waiting = build === BUILD ? null : build;
    } catch {
      // Offline. The next check will do.
    } finally {
      checking = false;
    }
    move();
  };

  const touch = () => {
    touchedAt = Date.now();
  };
  for (const name of ["pointerdown", "keydown", "wheel", "touchmove"]) window.addEventListener(name, touch, { capture: true, passive: true });
  // Heard before the app's own handlers. Whatever saves at once clears it again straight away.
  for (const name of ["input", "change"]) window.addEventListener(name, () => (typed = true), { capture: true });
  onSave(() => (typed = false));
  window.addEventListener("hashchange", () => (typed = false));

  document.addEventListener("visibilitychange", () => void check());
  window.addEventListener("pageshow", () => void check());
  window.addEventListener("online", () => void check());
  // A new version takes the old one's files off the site, so a screen not opened before can't load.
  window.addEventListener("vite:preloadError", () => void check());
  window.setInterval(() => void check(), CHECK_EVERY_MS);
  window.setInterval(move, 1_000);
  void check();
}
