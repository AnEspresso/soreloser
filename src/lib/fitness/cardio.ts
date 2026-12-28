import { addWeeks, format, startOfWeek } from "date-fns";
import { MUSCLE_ORDER, type Muscle } from "./types.ts";

export const CLASS_TYPES = [
  "cycling",
  "bike-bootcamp",
  "running",
  "walking",
  "tread-bootcamp",
  "rowing",
  "row-bootcamp",
  "strength",
  "cardio",
  "yoga",
  "pilates",
  "barre",
  "stretching",
  "meditation",
  "other",
] as const;
export type ClassType = (typeof CLASS_TYPES)[number];

export const CLASS_LABEL: Record<ClassType, string> = {
  cycling: "Cycling",
  "bike-bootcamp": "Bike bootcamp",
  running: "Running",
  walking: "Walking",
  "tread-bootcamp": "Tread bootcamp",
  rowing: "Rowing",
  "row-bootcamp": "Row bootcamp",
  strength: "Strength",
  cardio: "Cardio",
  yoga: "Yoga",
  pilates: "Pilates",
  barre: "Barre",
  stretching: "Stretching",
  meditation: "Meditation",
  other: "Other",
};

export const BODY_PARTS = ["full", "upper", "lower", "core", "arms", "chest-back"] as const;
export type BodyPart = (typeof BODY_PARTS)[number];

export const BODY_PART_LABEL: Record<BodyPart, string> = {
  full: "Full body",
  upper: "Upper body",
  lower: "Glutes and legs",
  core: "Core",
  arms: "Arms and shoulders",
  "chest-back": "Chest and back",
};

export const EFFORTS = ["easy", "moderate", "hard"] as const;
export type Effort = (typeof EFFORTS)[number];

export const EFFORT_LABEL: Record<Effort, string> = { easy: "Easy", moderate: "Moderate", hard: "Hard" };

/** The CDC's talk test, so two people mean the same thing by hard. */
export const EFFORT_HINT: Record<Effort, string> = {
  easy: "You could chat the whole way through.",
  moderate: "You could talk, but not sing.",
  hard: "Only a few words before a breath.",
};

/** Percent of the class spent on each muscle, the way Peloton's Body activity screen lists it. */
export type MuscleShare = Partial<Record<Muscle, number>>;

/** A Peloton class, or a ride read off the bike's own screen, such as a Stryde's Free Ride. */
export const CARDIO_SOURCES = ["peloton", "bike"] as const;
export type CardioSource = (typeof CARDIO_SOURCES)[number];

export interface CardioLog {
  id: string;
  source: CardioSource;
  type: ClassType;
  /** For strength classes. */
  bodyPart?: BodyPart;
  title?: string;
  /** When it started. */
  at: string;
  minutes: number;
  calories?: number;
  distanceMi?: number;
  outputKj?: number;
  /** Averages from the bike's own screen. Output is kept as shown, since bikes don't agree on the unit. */
  cadence?: number;
  resistance?: number;
  bikeOutput?: number;
  effort: Effort;
  /** Read from the Body activity screen. Used in place of the class type's usual split. */
  body?: MuscleShare;
  createdAt: string;
}

/**
 * How taxing 30 moderate minutes are, in the same units as lifting recovery: 10 hard sets on one muscle
 * empties it. These are estimates, tuned so a 30 minute ride costs the legs about as much as two hard sets each.
 */
const LOAD_PER_30: Record<ClassType, number> = {
  cycling: 12,
  "bike-bootcamp": 13,
  running: 12,
  walking: 5,
  "tread-bootcamp": 13,
  rowing: 13,
  "row-bootcamp": 13,
  strength: 14,
  cardio: 10,
  yoga: 5,
  pilates: 6,
  barre: 7,
  stretching: 0,
  meditation: 0,
  other: 0,
};

const STRENGTH_SHARE: Record<BodyPart, MuscleShare> = {
  full: { chest: 10, back: 12, shoulders: 10, biceps: 6, triceps: 6, quads: 14, hamstrings: 10, glutes: 14, core: 12 },
  upper: { chest: 18, back: 20, shoulders: 20, biceps: 13, triceps: 13, traps: 6, core: 6 },
  lower: { quads: 30, hamstrings: 20, glutes: 30, calves: 6, core: 8 },
  core: { core: 70, glutes: 8, shoulders: 6 },
  arms: { shoulders: 32, biceps: 26, triceps: 26, core: 5 },
  "chest-back": { chest: 36, back: 36, shoulders: 8, biceps: 6, triceps: 6, core: 4 },
};

// The cycling split is Peloton's own, from a class's Body activity screen. The rest are estimates.
const CYCLING: MuscleShare = { hamstrings: 17, quads: 17, glutes: 16, calves: 12, core: 11 };
const RUNNING: MuscleShare = { quads: 20, hamstrings: 20, glutes: 18, calves: 20, core: 10 };
const ROWING: MuscleShare = { back: 18, quads: 16, glutes: 14, hamstrings: 12, core: 12, shoulders: 8, biceps: 8 };

const TYPE_SHARE: Record<ClassType, MuscleShare> = {
  cycling: CYCLING,
  "bike-bootcamp": blend(CYCLING, STRENGTH_SHARE.full),
  running: RUNNING,
  walking: RUNNING,
  "tread-bootcamp": blend(RUNNING, STRENGTH_SHARE.full),
  rowing: ROWING,
  "row-bootcamp": blend(ROWING, STRENGTH_SHARE.full),
  strength: STRENGTH_SHARE.full,
  cardio: { quads: 22, glutes: 18, core: 16, calves: 14, hamstrings: 10, shoulders: 8 },
  yoga: { core: 22, shoulders: 16, quads: 14, hamstrings: 10, glutes: 10, back: 8, triceps: 6 },
  pilates: { core: 50, glutes: 18, hamstrings: 8 },
  barre: { glutes: 28, quads: 24, core: 16, calves: 14 },
  stretching: {},
  meditation: {},
  other: {},
};

function blend(a: MuscleShare, b: MuscleShare): MuscleShare {
  const out: MuscleShare = {};
  for (const muscle of MUSCLE_ORDER) {
    const value = ((a[muscle] ?? 0) + (b[muscle] ?? 0)) / 2;
    if (value > 0) out[muscle] = value;
  }
  return out;
}

const EFFORT_SCALE: Record<Effort, number> = { easy: 0.7, moderate: 1, hard: 1.35 };

type CreditInput = Pick<CardioLog, "type" | "bodyPart" | "minutes" | "effort" | "body">;

export function classShare(log: Pick<CardioLog, "type" | "bodyPart" | "body">): MuscleShare {
  if (log.body && Object.keys(log.body).length) return log.body;
  if (log.type === "strength") return STRENGTH_SHARE[log.bodyPart ?? "full"];
  return TYPE_SHARE[log.type];
}

/** Load on each muscle, in hard-set units. */
export function cardioFatigue(log: CreditInput): Partial<Record<Muscle, number>> {
  // "Other" has no usual load, so with a Body activity photo it counts like a cardio class.
  const base = log.type === "other" && log.body ? LOAD_PER_30.cardio : LOAD_PER_30[log.type];
  const total = base * (Math.min(120, Math.max(0, log.minutes)) / 30) * EFFORT_SCALE[log.effort];
  const out: Partial<Record<Muscle, number>> = {};
  if (!(total > 0)) return out;
  for (const [muscle, share] of Object.entries(classShare(log)) as [Muscle, number][]) out[muscle] = (total * share) / 100;
  return out;
}

/** Muscles in order of how much recovery the class costs them, as points off the 0 to 100 score. */
export function creditList(log: CreditInput): { muscle: Muscle; points: number }[] {
  return (Object.entries(cardioFatigue(log)) as [Muscle, number][])
    .map(([muscle, load]) => ({ muscle, points: Math.min(100, Math.round(load * 10)) }))
    .filter((item) => item.points > 0)
    .sort((a, b) => b.points - a.points || MUSCLE_ORDER.indexOf(a.muscle) - MUSCLE_ORDER.indexOf(b.muscle));
}

export function cardioEnd(log: Pick<CardioLog, "at" | "minutes">): Date {
  return new Date(new Date(log.at).getTime() + log.minutes * 60_000);
}

export function cardioTitle(log: Pick<CardioLog, "type" | "bodyPart" | "title"> & { source?: CardioSource }): string {
  if (log.title?.trim()) return log.title.trim();
  if (log.source === "bike") return "Free ride";
  if (log.type === "strength" && log.bodyPart) return `${BODY_PART_LABEL[log.bodyPart]} strength`;
  if (log.type === "other") return "Peloton workout";
  return CLASS_LABEL[log.type];
}

/** The numbers under a logged workout, joined for one line. */
export function cardioDetails(log: CardioLog): string {
  return [
    `${log.minutes} min`,
    log.calories && `${log.calories} cal`,
    log.distanceMi && `${log.distanceMi} mi`,
    log.outputKj && `${log.outputKj} kJ`,
    log.cadence && `${log.cadence} rpm`,
    log.resistance && `resistance ${log.resistance}`,
    log.bikeOutput && `output ${log.bikeOutput}`,
  ]
    .filter(Boolean)
    .join(" · ");
}

/** The same workout already in a log: started within 10 minutes, and about as long. */
export function findTwin(logs: CardioLog[], at: Date, minutes: number, exceptId?: string): CardioLog | undefined {
  return logs.find(
    (log) => log.id !== exceptId && Math.abs(new Date(log.at).getTime() - at.getTime()) <= 10 * 60_000 && Math.abs(log.minutes - minutes) <= 2,
  );
}

export interface CardioTotals {
  count: number;
  minutes: number;
  calories: number;
  /** Workouts saved without calories, so a total is never passed off as complete. */
  missingCalories: number;
}

export function cardioTotals(logs: CardioLog[], from: Date, to: Date): CardioTotals {
  const inside = logs.filter((log) => {
    const at = new Date(log.at);
    return at >= from && at < to;
  });
  return {
    count: inside.length,
    minutes: inside.reduce((sum, log) => sum + log.minutes, 0),
    calories: inside.reduce((sum, log) => sum + (log.calories ?? 0), 0),
    missingCalories: inside.filter((log) => log.calories == null).length,
  };
}

export function cardioThisWeek(logs: CardioLog[], now: Date): CardioTotals {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  return cardioTotals(logs, start, addWeeks(start, 1));
}

export function calorieWeeks(logs: CardioLog[], weeks: number, now: Date) {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  return Array.from({ length: weeks }, (_, index) => {
    const weekStart = addWeeks(start, index - (weeks - 1));
    const totals = cardioTotals(logs, weekStart, addWeeks(weekStart, 1));
    return { label: format(weekStart, "MMM d"), volume: totals.calories, sessions: totals.count };
  });
}

function positive(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function isCardio(value: unknown): value is CardioLog {
  if (!value || typeof value !== "object") return false;
  const log = value as CardioLog;
  const optional = (item: unknown) => item == null || positive(item);
  return (
    typeof log.id === "string" &&
    CLASS_TYPES.includes(log.type) &&
    (log.bodyPart == null || BODY_PARTS.includes(log.bodyPart)) &&
    typeof log.at === "string" &&
    Number.isFinite(new Date(log.at).getTime()) &&
    positive(log.minutes) &&
    EFFORTS.includes(log.effort) &&
    optional(log.calories) &&
    optional(log.distanceMi) &&
    optional(log.outputKj) &&
    optional(log.cadence) &&
    optional(log.resistance) &&
    optional(log.bikeOutput) &&
    (log.title == null || typeof log.title === "string") &&
    (log.body == null ||
      (typeof log.body === "object" &&
        Object.entries(log.body).every(([muscle, share]) => (MUSCLE_ORDER as readonly string[]).includes(muscle) && positive(share))))
  );
}
