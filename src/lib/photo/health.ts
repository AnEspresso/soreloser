import type { BodyPart, ClassType } from "../fitness/cardio.ts";

/**
 * Workouts copied from Apple Health by an iPhone shortcut, one per line:
 *   Type | Start | Duration | Active calories
 * A web page can't open Apple Health itself, and a link from Shortcuts opens Safari, which keeps its own
 * copy of the log when the app is on the home screen. Pasting works in both.
 */
export interface HealthWorkout {
  name: string;
  type?: ClassType;
  bodyPart?: BodyPart;
  /** Local start time as YYYY-MM-DDTHH:mm. Missing when the shortcut left the start blank. */
  at?: string;
  minutes: number;
  calories?: number;
}

const KINDS: [RegExp, ClassType, BodyPart?][] = [
  [/cycling|biking|\bbike\b|\bride\b/i, "cycling"],
  [/walk|hik/i, "walking"],
  [/\brun|running/i, "running"],
  [/row/i, "rowing"],
  [/core/i, "strength", "core"],
  [/strength/i, "strength"],
  [/yoga/i, "yoga"],
  [/pilates/i, "pilates"],
  [/barre/i, "barre"],
  [/flexibility|stretch|cooldown|cool down/i, "stretching"],
  [/mind and body|meditation/i, "meditation"],
  [/interval|hiit|cardio|kickbox|boxing|dance/i, "cardio"],
];

export function parseDuration(text: string): number | undefined {
  const t = text.trim().toLowerCase();
  const clock = /^(?:(\d{1,2}):)?(\d{1,2}):(\d{2})(?:\.\d+)?$/.exec(t);
  let minutes: number;
  if (clock) minutes = Number(clock[1] ?? 0) * 60 + Number(clock[2]) + Number(clock[3]) / 60;
  else {
    const parts = [...t.matchAll(/(\d+(?:\.\d+)?)\s*(hours?|hrs?|hr|h|minutes?|mins?|min|m|seconds?|secs?|sec|s)\b/g)];
    if (parts.length) minutes = parts.reduce((sum, part) => sum + Number(part[1]) * (part[2]!.startsWith("h") ? 60 : part[2]!.startsWith("m") ? 1 : 1 / 60), 0);
    // A bare number could be seconds, so a big one is left alone.
    else minutes = /^\d+(?:\.\d+)?$/.test(t) && Number(t) <= 300 ? Number(t) : NaN;
  }
  const rounded = Math.round(minutes);
  return rounded >= 1 && rounded <= 600 ? rounded : undefined;
}

function parseStart(text: string, now: Date): string | undefined {
  const clean = text.replace(/[\u202f\u00a0]/g, " ").replace(/\s+at\s+/i, " ").trim();
  if (!/\d{4}/.test(clean) || !/\d:\d{2}/.test(clean)) return undefined;
  const date = new Date(clean);
  if (!Number.isFinite(date.getTime()) || date.getTime() > now.getTime() + 60_000) return undefined;
  return localStamp(date);
}

export function localStamp(date: Date): string {
  const two = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}T${two(date.getHours())}:${two(date.getMinutes())}`;
}

export function parseHealth(text: string, now: Date): HealthWorkout[] {
  const out: HealthWorkout[] = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line.split("|").map((part) => part.trim());
    if (parts.length < 3) continue;
    const [name = "", start = "", duration = "", energy = ""] = parts;
    const at = parseStart(start, now);
    const minutes = parseDuration(duration);
    if (!name || !minutes || (start && !at)) continue;
    const kind = KINDS.find(([pattern]) => pattern.test(name));
    const burned = /^((?:\d{1,3},\d{3}|\d+)(?:\.\d+)?)\s*(?:k?cal(?:ories)?)?$/i.exec(energy);
    const calories = burned ? Math.round(Number(burned[1]!.replace(",", ""))) : undefined;
    out.push({ name: name.slice(0, 60), type: kind?.[1], bodyPart: kind?.[2], at, minutes, calories: calories && calories <= 5000 ? calories : undefined });
  }
  return out.sort((a, b) => (b.at ?? "").localeCompare(a.at ?? "")).slice(0, 20);
}
