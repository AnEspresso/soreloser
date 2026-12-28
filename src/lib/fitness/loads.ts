import { epley, isDone, lastEntry, roundWeight, uiStep } from "./engine.ts";
import { getExercise } from "./catalog.ts";
import { isLegLift } from "./rides.ts";
import { KG_PER_LB, type Exercise, type Profile, type Workout } from "./types.ts";

/*
 * First weights. The catalog's baseLb is what a 180 lb man with some training might lift, so it is scaled to
 * whoever is lifting, then lowered again, because a first set that is too light costs nothing.
 *
 * Size: strength goes up with body mass to the power of 0.67 (Muscle Strength Testing: Use of Normalisation for
 * Body Size, Sports Medicine 2002;32(10):615-631).
 * Sex: women were about 52% as strong as men in the upper body and 66% in the lower (Eur J Appl Physiol
 * 1993;66(3):254-62, 16 people). SEX is what is left of that gap once a 140 lb woman and a 180 lb man are
 * scaled for size.
 * The height cap and the first-time cut are this app's own.
 */
const REFERENCE_LB = 180;
const SIZE_POWER = 0.67;
const SEX = { upper: 0.62, lower: 0.78 };
const FIRST_TIME = 0.85;
const LEVEL = { beginner: 0.7, intermediate: 1, advanced: 1.15 };

/** Goes up when first weights change, so a plan made the old way is made again. */
export const LOADS = 2;

export const WEIGHT_RANGE = [60, 600] as const;
export const HEIGHT_RANGE = [42, 90] as const;

export function inRange(value: number | undefined, [low, high]: readonly [number, number]): value is number {
  return typeof value === "number" && value >= low && value <= high;
}

/** Anything not given counts as the lighter guess. */
function sizeLb(profile: Profile): number {
  const weight = inRange(profile.bodyWeightLb, WEIGHT_RANGE) ? profile.bodyWeightLb : profile.sex === "male" ? 165 : 130;
  // Past this, more body weight says little about how much someone can lift.
  const most = inRange(profile.heightIn, HEIGHT_RANGE) ? (27 * profile.heightIn ** 2) / 703 : 200;
  return Math.min(weight, most);
}

/** What the numbers alone suggest, before anything is known about how this person lifts. */
function byBody(exercise: Exercise, profile: Profile): number {
  const sex = profile.sex === "male" ? 1 : isLegLift(exercise) ? SEX.lower : SEX.upper;
  return exercise.baseLb * (sizeLb(profile) / REFERENCE_LB) ** SIZE_POWER * sex * LEVEL[profile.level];
}

const barLb = (profile: Profile) => (profile.units === "kg" ? 20 / KG_PER_LB : 45);
const usualReps = (exercise: Exercise) => (exercise.compound ? 8 : 12);
const isWeighed = (exercise: Exercise) => exercise.baseLb > 0 && exercise.stepLb > 0 && exercise.load !== "added" && exercise.metric !== "sec" && !exercise.rehab;

function roundDown(load: number, exercise: Exercise, profile: Profile): number {
  const step = uiStep(exercise, profile.units) / (profile.units === "kg" ? KG_PER_LB : 1);
  const weight = roundWeight(load, exercise.stepLb, profile.units);
  const under = weight > load + 0.01 ? weight - step : weight;
  return Math.max(exercise.kit === "barbell" ? barLb(profile) : step, under);
}

/**
 * How this person's real lifts compare with the numbers, for the same half of the body.
 * Someone who had to go lighter on one press starts lighter on the next one too.
 */
function byLifting(exercise: Exercise, profile: Profile, history: Workout[]): number {
  const legs = isLegLift(exercise);
  const seen = new Set<string>();
  const ratios: number[] = [];
  for (const workout of history.slice(-20).reverse()) {
    for (const { exerciseId } of workout.entries) {
      if (seen.has(exerciseId)) continue;
      seen.add(exerciseId);
      const other = getExercise(exerciseId);
      const entry = other && isWeighed(other) && isLegLift(other) === legs ? lastEntry(history, exerciseId) : undefined;
      const sets = entry?.sets.filter(isDone) ?? [];
      const last = sets.at(-1);
      if (!other || !entry || !last || !(last.weightLb > 0)) continue;
      const missed = sets.some((set) => set.reps < entry.targetReps);
      const spare = missed ? 0 : last.rpe ? 10 - last.rpe : 3;
      const ratio = epley(last.weightLb, last.reps + spare) / epley(byBody(other, profile), usualReps(other));
      // First weights are low on purpose, so doing one as planned is no sign of being weaker.
      const asPlanned = spare > 1 && last.weightLb >= roundDown(byBody(other, profile) * FIRST_TIME, other, profile) - 0.01;
      ratios.push(asPlanned ? Math.max(1, ratio) : ratio);
    }
  }
  if (!ratios.length) return 1;
  ratios.sort((a, b) => a - b);
  const middle = ratios[Math.floor((ratios.length - 1) / 2)]!;
  // One strong lift is a hint. Several are a pattern.
  const trusted = middle > 1 && ratios.length < 3 ? (1 + middle) / 2 : middle;
  return Math.min(1.6, Math.max(0.35, trusted));
}

function firstLoad(exercise: Exercise, profile: Profile, history: Workout[]): number {
  return byBody(exercise, profile) * byLifting(exercise, profile, history) * FIRST_TIME;
}

/** The weight for a lift this person has never logged, rounded down. */
export function starterWeight(exercise: Exercise, profile: Profile, history: Workout[]): number {
  return isWeighed(exercise) ? roundDown(firstLoad(exercise, profile, history), exercise, profile) : 0;
}

/** Full body-weight pulls and dips are more than most people can do for sets without having trained for them. */
const WHOLE_BODY = new Set(["bw-pullup", "bw-chin", "bw-dip", "bw-nordic"]);

/** False when even the lightest way to do a lift is likely too heavy, so the plan looks for another one first. */
export function suitsPerson(exercise: Exercise, profile: Profile, history: Workout[]): boolean {
  if (lastEntry(history, exercise.id)) return true;
  if (WHOLE_BODY.has(exercise.id)) return profile.level === "advanced" || (profile.sex === "male" && profile.level !== "beginner");
  return exercise.kit !== "barbell" || firstLoad(exercise, profile, history) >= barLb(profile) * 0.95;
}
