import { addWeeks, startOfWeek } from "date-fns";
import { cardioEnd, classShare, type CardioLog, type ClassType } from "./cardio.ts";
import type { Exercise, Focus, Muscle } from "./types.ts";

const LEGS: readonly Muscle[] = ["quads", "hamstrings", "glutes", "calves"];
export const LEG_FOCUSES: readonly Focus[] = ["legs", "lower"];

/**
 * After hard cycling, leg press reps were down at 4 and 8 hours and back to normal at 24. Bench press
 * didn't change. Sporer and Wenger, 2003, Journal of Strength and Conditioning Research.
 */
export const RIDE_WINDOW_HOURS = 24;
/** How much lighter leg lifts get when leg day can't move. These two amounts are this app's own. */
export const RIDE_LOAD = 0.9;
export const RIDE_SETS_OFF = 1;

/** How much of a class of each type is steady cardio. The rest of a bootcamp is lifting. */
const CARDIO_PART: Partial<Record<ClassType, number>> = {
  cycling: 1,
  running: 1,
  walking: 1,
  rowing: 1,
  cardio: 1,
  "bike-bootcamp": 0.5,
  "tread-bootcamp": 0.5,
  "row-bootcamp": 0.5,
};

/** Hard for 20 minutes or more, or moderate for an hour or more, with the legs doing a real part of it. */
export function isHardOnLegs(log: CardioLog): boolean {
  const long = log.effort === "hard" ? log.minutes >= 20 : log.effort === "moderate" && log.minutes >= 60;
  if (!long || !(CARDIO_PART[log.type] || log.type === "strength")) return false;
  const share = classShare(log);
  return LEGS.reduce((sum, muscle) => sum + (share[muscle] ?? 0), 0) >= 40;
}

/** The latest ride or class still in the way of heavy leg work, or null. */
export function rideInTheWay(cardio: CardioLog[], now: Date, ignored: readonly string[] = []): CardioLog | null {
  let latest: CardioLog | null = null;
  for (const log of cardio) {
    if (ignored.includes(log.id) || !isHardOnLegs(log)) continue;
    if (new Date(log.at).getTime() > now.getTime() + 60_000 || rideClears(log) <= now) continue;
    if (!latest || log.at > latest.at) latest = log;
  }
  return latest;
}

export function rideClears(log: CardioLog): Date {
  return new Date(cardioEnd(log).getTime() + RIDE_WINDOW_HOURS * 36e5);
}

export function isLegLift(exercise: Exercise): boolean {
  return exercise.primary.some((muscle) => LEGS.includes(muscle));
}

export function rideName(log: CardioLog): string {
  const kind = log.type === "cycling" ? "ride" : log.type === "running" ? "run" : log.type === "rowing" ? "row" : "class";
  return `${log.minutes}-minute ${kind}`;
}

export interface CardioGoal {
  /** Easy minutes plus twice the hard ones, the way the guidelines count them. */
  total: number;
  easy: number;
  hard: number;
}

/** U.S. guidelines for adults: 150 to 300 easy minutes a week, or half that if hard, or a mix. */
export const CARDIO_GOALS = [75, 150, 225, 300] as const;
export const DEFAULT_CARDIO_GOAL = 150;

/** The split between easy and hard is this app's suggestion. Any mix that reaches the total counts. */
export function cardioGoal(total: number = DEFAULT_CARDIO_GOAL): CardioGoal {
  return { total, easy: Math.round((total * 0.6) / 5) * 5, hard: Math.round((total * 0.2) / 5) * 5 };
}

export interface CardioWeek {
  easy: number;
  hard: number;
  counted: number;
}

/** This week's cardio minutes. Easy and moderate are both effort you can talk through, so both land in easy. */
export function cardioWeek(cardio: CardioLog[], now: Date): CardioWeek {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const end = addWeeks(start, 1);
  let easy = 0;
  let hard = 0;
  for (const log of cardio) {
    const at = new Date(log.at);
    if (at < start || at >= end) continue;
    const minutes = log.minutes * (CARDIO_PART[log.type] ?? 0);
    if (log.effort === "hard") hard += minutes;
    else easy += minutes;
  }
  easy = Math.round(easy);
  hard = Math.round(hard);
  return { easy, hard, counted: easy + hard * 2 };
}
