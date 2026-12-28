import { LOADS, starterWeight, suitsPerson } from "./loads.ts";
import { addDays, addWeeks, format, startOfWeek } from "date-fns";
import { CATALOG, getExercise } from "./catalog.ts";
import { cardioFatigue, cardioEnd, type CardioLog } from "./cardio.ts";
import { injuryClause, restrictionFor, type Injury, type Restriction } from "./injuries.ts";
import { buildRehab } from "./rehab.ts";
import { isLegLift, LEG_FOCUSES, RIDE_LOAD, RIDE_SETS_OFF, rideClears, rideInTheWay, rideName } from "./rides.ts";
import {
  FOCUS_LABEL,
  FOCUS_MUSCLES,
  KG_PER_LB,
  MUSCLE_LABEL,
  MUSCLE_ORDER,
  SPLIT_LABEL,
  type Exercise,
  type Focus,
  type Gear,
  type Goal,
  type Kit,
  type Level,
  type Muscle,
  type Pattern,
  type PersonalRecord,
  type Profile,
  type SetPlan,
  type Split,
  type Units,
  type Workout,
  type WorkoutEntry,
} from "./types.ts";

const LEVEL_RANK: Record<Level, number> = {
  beginner: 0,
  intermediate: 1,
  advanced: 2,
};

const ROTATIONS: Record<Exclude<Split, "auto">, Focus[]> = {
  ppl: ["push", "pull", "legs"],
  "upper-lower": ["upper", "lower"],
  full: ["full"],
  "body-part": ["chest", "back", "legs", "shoulders", "arms"],
};

interface Slot {
  patterns?: Pattern[];
  muscles?: Muscle[];
  compound?: boolean;
}

const SLOTS: Record<Focus, Slot[]> = {
  push: [
    { patterns: ["hpush"], compound: true },
    { patterns: ["vpush"], compound: true },
    { patterns: ["hpush"], compound: true },
    { muscles: ["shoulders"], compound: false },
    { muscles: ["triceps"], compound: false },
    { muscles: ["chest"], compound: false },
    { muscles: ["shoulders"], compound: false },
    { patterns: ["core"] },
  ],
  pull: [
    { patterns: ["hpull"], compound: true },
    { patterns: ["vpull"], compound: true },
    { patterns: ["hpull"], compound: true },
    { muscles: ["shoulders"], compound: false },
    { muscles: ["biceps"], compound: false },
    { muscles: ["back"], compound: false },
    { muscles: ["traps"], compound: false },
    { muscles: ["biceps"], compound: false },
  ],
  legs: [
    { patterns: ["squat"], compound: true },
    { patterns: ["hinge"], compound: true },
    { patterns: ["lunge"], compound: true },
    { muscles: ["hamstrings"], compound: false },
    { muscles: ["calves"], compound: false },
    { muscles: ["glutes"], compound: false },
    { patterns: ["core"] },
    { muscles: ["quads"], compound: false },
  ],
  upper: [
    { patterns: ["hpush"], compound: true },
    { patterns: ["hpull", "vpull"], compound: true },
    { patterns: ["vpush"], compound: true },
    { patterns: ["hpull", "vpull"], compound: true },
    { muscles: ["shoulders"], compound: false },
    { muscles: ["biceps", "triceps"], compound: false },
    { muscles: ["chest", "back"], compound: false },
    { patterns: ["core"] },
  ],
  lower: [
    { patterns: ["squat"], compound: true },
    { patterns: ["hinge"], compound: true },
    { patterns: ["lunge"], compound: true },
    { muscles: ["hamstrings"], compound: false },
    { muscles: ["glutes"], compound: false },
    { muscles: ["calves"], compound: false },
    { patterns: ["core"] },
    { muscles: ["quads"], compound: false },
  ],
  full: [
    { patterns: ["squat", "hinge"], compound: true },
    { patterns: ["hpush"], compound: true },
    { patterns: ["hpull", "vpull"], compound: true },
    { patterns: ["hinge", "lunge"], compound: true },
    { muscles: ["shoulders"], compound: false },
    { patterns: ["core"] },
    { muscles: ["biceps", "triceps"], compound: false },
    { muscles: ["quads", "hamstrings", "glutes"], compound: false },
  ],
  chest: [
    { patterns: ["hpush"], compound: true },
    { patterns: ["hpush"], compound: true },
    { muscles: ["chest"], compound: false },
    { muscles: ["chest"], compound: false },
    { muscles: ["triceps"], compound: false },
    { muscles: ["shoulders"], compound: false },
    { muscles: ["triceps"], compound: false },
    { patterns: ["core"] },
  ],
  back: [
    { patterns: ["hpull"], compound: true },
    { patterns: ["vpull"], compound: true },
    { patterns: ["hpull"], compound: true },
    { muscles: ["back"], compound: false },
    { muscles: ["biceps"], compound: false },
    { muscles: ["traps"], compound: false },
    { muscles: ["shoulders"], compound: false },
    { muscles: ["biceps"], compound: false },
  ],
  shoulders: [
    { patterns: ["vpush"], compound: true },
    { patterns: ["vpush"], compound: true },
    { muscles: ["shoulders"], compound: false },
    { muscles: ["shoulders"], compound: false },
    { muscles: ["triceps"], compound: false },
    { muscles: ["traps"], compound: false },
    { patterns: ["hpull"], compound: true },
    { patterns: ["core"] },
  ],
  arms: [
    { muscles: ["biceps"], compound: false },
    { muscles: ["triceps"], compound: false },
    { muscles: ["biceps"], compound: false },
    { muscles: ["triceps"], compound: false },
    { muscles: ["shoulders"], compound: false },
    { patterns: ["hpush"], compound: true },
    { patterns: ["vpull"], compound: true },
    { patterns: ["core"] },
  ],
};

export const SELECTABLE_KITS: Kit[] = [
  "barbell",
  "dumbbell",
  "cable",
  "machine",
  "kettlebell",
  "band",
];

export const SELECTABLE_GEAR: Gear[] = ["rack", "bench", "pullup"];

export function preset(name: "gym" | "home" | "dumbbells" | "bodyweight"): Pick<Profile, "equipment" | "gear"> {
  if (name === "gym") return { equipment: [...SELECTABLE_KITS], gear: [...SELECTABLE_GEAR] };
  if (name === "home") return { equipment: ["barbell", "dumbbell", "band"], gear: ["rack", "bench", "pullup"] };
  if (name === "dumbbells") return { equipment: ["dumbbell"], gear: ["bench"] };
  return { equipment: [], gear: [] };
}

export function defaultTrainingDays(days: number): number[] {
  const table: Record<number, number[]> = {
    2: [2, 5],
    3: [1, 3, 5],
    4: [1, 2, 4, 5],
    5: [1, 2, 3, 4, 5],
    6: [1, 2, 3, 4, 5, 6],
  };
  return table[days] ?? table[4]!;
}

export function canDo(exercise: Exercise, profile: Profile): boolean {
  if (exercise.kit === "band") return profile.equipment.includes("band");
  if (exercise.kit !== "bodyweight" && !profile.equipment.includes(exercise.kit)) return false;
  return exercise.gear.every((gear) => profile.gear.includes(gear));
}

function levelOk(exercise: Exercise, profile: Profile) {
  return LEVEL_RANK[exercise.level] <= LEVEL_RANK[profile.level];
}

function hash(value: string): number {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) {
    h ^= value.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function average(values: number[]): number {
  if (!values.length) return 100;
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

/** True when a session has real training in it, not only rehab moves. */
export function hasLifting(workout: Workout): boolean {
  return workout.entries.some((entry) => !entry.rehabFor);
}

export function freshnessMap(history: Workout[], now: Date, cardio: CardioLog[] = []): Record<Muscle, number> {
  const fatigue = Object.fromEntries(MUSCLE_ORDER.map((muscle) => [muscle, 0])) as Record<Muscle, number>;
  for (const workout of history) {
    if (!workout.finishedAt) continue;
    const hours = (now.getTime() - new Date(workout.finishedAt).getTime()) / 36e5;
    if (hours < 0 || hours > 96) continue;
    const decay = Math.exp(-hours / 32);
    for (const entry of workout.entries) {
      const exercise = getExercise(entry.exerciseId);
      if (!exercise || exercise.rehab) continue;
      const working = entry.sets.filter((set) => set.completed && !set.warmup);
      if (!working.length) continue;
      const load = working.length * (exercise.compound ? 1 : 0.6) * decay;
      for (const muscle of exercise.primary) fatigue[muscle] += load;
      for (const muscle of exercise.secondary) fatigue[muscle] += load * 0.4;
    }
  }
  for (const log of cardio) {
    // Logged with "now" as the start, a class just finished ends a little in the future. Count it as over.
    const hours = Math.max(0, (now.getTime() - cardioEnd(log).getTime()) / 36e5);
    if (new Date(log.at).getTime() > now.getTime() + 60_000 || hours > 96) continue;
    const decay = Math.exp(-hours / 32);
    for (const [muscle, load] of Object.entries(cardioFatigue(log)) as [Muscle, number][]) fatigue[muscle] += load * decay;
  }
  const out = {} as Record<Muscle, number>;
  for (const muscle of MUSCLE_ORDER) {
    out[muscle] = Math.round(Math.max(0, Math.min(100, 100 - (fatigue[muscle] / 10) * 100)));
  }
  return out;
}

export function freshnessNote(map: Record<Muscle, number>, historyCount: number): string {
  if (historyCount === 0) return "Nothing is fatigued yet. The first sessions teach the app your recovery.";
  const ranked = MUSCLE_ORDER.map((muscle) => ({ muscle, value: map[muscle] }));
  const freshest = ranked.reduce((best, item) => (item.value > best.value ? item : best));
  const slowest = ranked.reduce((best, item) => (item.value < best.value ? item : best));
  if (freshest.value - slowest.value < 12) return "Recovery is even across the board.";
  return `${MUSCLE_LABEL[freshest.muscle]} is the freshest. ${MUSCLE_LABEL[slowest.muscle]} still needs time.`;
}

export function readinessLabel(score: number): string {
  if (score >= 80) return "Fresh";
  if (score >= 55) return "Ready";
  if (score >= 35) return "Working";
  return "Fatigued";
}

function autoRotation(days: number): Focus[] {
  if (days <= 3) return ["full"];
  if (days === 4) return ["upper", "lower"];
  return ["push", "pull", "legs"];
}

/** Below this, the other muscles aren't fresh enough to be worth moving leg day for. */
const FRESH_ENOUGH = 55;

function chooseFocus(profile: Profile, history: Workout[], now: Date, cardio: CardioLog[], ride: CardioLog | null) {
  const rotation = profile.split === "auto" ? autoRotation(profile.daysPerWeek) : ROTATIONS[profile.split];
  const last = [...history].reverse().find((workout) => workout.finishedAt && hasLifting(workout));
  const index = last ? rotation.indexOf(last.focus) : -1;
  // Leg day that a ride pushed back is next, not a whole rotation away.
  const owed = last?.ride?.effect === "moved" ? last.ride.from : undefined;
  const planned = owed && rotation.includes(owed) ? owed : (rotation[(index + 1) % rotation.length] ?? rotation[0]!);
  const fresh = freshnessMap(history, now, cardio);
  const score = (focus: Focus) => average(FOCUS_MUSCLES[focus].map((muscle) => fresh[muscle] ?? 100));
  let chosen = planned;
  if (score(planned) < 50) {
    const alt = rotation
      .filter((focus) => focus !== planned)
      .sort((a, b) => score(b) - score(a))[0];
    if (alt && score(alt) >= score(planned) + 20) chosen = alt;
  }
  if (ride && LEG_FOCUSES.includes(chosen)) {
    const alt = rotation.filter((focus) => !LEG_FOCUSES.includes(focus) && focus !== "full").sort((a, b) => score(b) - score(a))[0];
    if (alt && score(alt) >= FRESH_ENOUGH) {
      return { focus: alt, waiting: chosen, reason: `Legs wait a day. Your ${rideName(ride)} was hard, and leg strength takes about a day to come back.`, fresh };
    }
  }
  const shifted = chosen !== planned;
  const reason = shifted
    ? `Moved to ${FOCUS_LABEL[chosen].toLowerCase()} so fresher muscles get the work.`
    : profile.split === "auto"
      ? `${FOCUS_LABEL[chosen]} is the freshest place for today's work.`
      : `Next in your ${SPLIT_LABEL[profile.split].toLowerCase()} rotation.`;
  return { focus: chosen, waiting: undefined, reason, fresh };
}

function exerciseCount(profile: Profile, deload: boolean) {
  const byMinutes: Record<number, number> = { 30: 4, 45: 5, 60: 6, 75: 7, 90: 8 };
  const base = byMinutes[profile.minutes] ?? 6;
  return Math.max(3, base - (profile.level === "beginner" ? 1 : 0) - (deload ? 1 : 0));
}

function prescription(exercise: Exercise, goal: Goal, deload: boolean) {
  if (exercise.metric === "sec") return { sets: 3, reps: 40, rest: 45 };
  if (exercise.pattern === "core") return { sets: 3, reps: 10, rest: 45 };
  if (exercise.compound) {
    if (goal === "strength") return { sets: deload ? 3 : 5, reps: 5, rest: 180 };
    if (goal === "hypertrophy") return { sets: deload ? 3 : 4, reps: 8, rest: 105 };
    if (goal === "athletic") return { sets: deload ? 3 : 4, reps: 5, rest: 150 };
    return { sets: 3, reps: 10, rest: 75 };
  }
  if (goal === "strength") return { sets: 3, reps: 8, rest: 90 };
  if (goal === "hypertrophy") return { sets: deload ? 2 : 3, reps: 12, rest: 60 };
  if (goal === "athletic") return { sets: 3, reps: 8, rest: 75 };
  return { sets: 3, reps: 12, rest: 60 };
}

export function roundWeight(lb: number, stepLb: number, units: Units): number {
  if (!(lb > 0)) return 0;
  const step = stepLb > 0 ? stepLb : 5;
  if (units === "kg") {
    const kg = lb * KG_PER_LB;
    const stepKg = step >= 10 ? 5 : step <= 2.5 ? 1.25 : 2.5;
    return (Math.round(kg / stepKg) * stepKg) / KG_PER_LB;
  }
  return Math.round(lb / step) * step;
}

export function toDisplay(lb: number, units: Units): number {
  return units === "kg" ? lb * KG_PER_LB : lb;
}

export function fromDisplay(value: number, units: Units): number {
  return units === "kg" ? value / KG_PER_LB : value;
}

export function formatWeight(lb: number, units: Units): string {
  const n = units === "kg" ? Math.round(lb * KG_PER_LB * 4) / 4 : Math.round(lb * 2) / 2;
  if (!Number.isFinite(n)) return "0";
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(2).replace(/0$/, "").replace(/\.$/, "");
}

export function formatVolume(lb: number, units: Units): string {
  const value = Math.round(toDisplay(lb, units));
  return value.toLocaleString("en-US");
}

export function uiStep(exercise: Exercise, units: Units): number {
  if (units === "kg") {
    if (exercise.stepLb >= 10) return 5;
    if (exercise.stepLb > 0 && exercise.stepLb <= 2.5) return 1.25;
    return 2.5;
  }
  return exercise.stepLb > 0 ? exercise.stepLb : 2.5;
}

export function loadCaption(exercise: Exercise): string | null {
  // A one-arm row or press uses a single weight, so "each hand" would be wrong there.
  if (exercise.load === "each") return exercise.perSide && !isLegLift(exercise) ? null : "each hand";
  if (exercise.load === "added") return "added";
  return null;
}

/** What the number of a set counts: "reps", "sec", "reps each side" or "sec each side". */
export function countLabel(exercise: Exercise): string {
  return `${exercise.metric === "sec" ? "sec" : "reps"}${exercise.perSide ? " each side" : ""}`;
}

/** The same, for after a plain "3 × 10", where "reps" goes without saying. */
export function countSuffix(exercise: Exercise | undefined): string {
  return `${exercise?.metric === "sec" ? " sec" : ""}${exercise?.perSide ? " each side" : ""}`;
}

export const isDone = (set: SetPlan) => set.completed && !set.warmup;

/** The last time this was done at full weight, or the last time at all. */
export function lastEntry(history: Workout[], exerciseId: string): WorkoutEntry | undefined {
  let eased: WorkoutEntry | undefined;
  for (let i = history.length - 1; i >= 0; i--) {
    const entry = history[i]?.entries.find((item) => item.exerciseId === exerciseId);
    if (!entry || !entry.sets.some((set) => set.completed && !set.warmup)) continue;
    if (!entry.eased) return entry;
    eased ??= entry;
  }
  return eased;
}

/** The ACSM suggests going up 2 to 10% at a time. Where the next weight is a bigger jump, reps go up first. */
const BIG_JUMP = 0.1;
const EXTRA_REPS = 4;

export function suggest(
  exercise: Exercise,
  profile: Profile,
  history: Workout[],
  deload: boolean,
  restriction: Restriction = "ok",
) {
  const rx = prescription(exercise, profile.goal, deload);
  const previous = lastEntry(history, exercise.id);
  let weight = previous ? 0 : starterWeight(exercise, profile, history);
  let reps = rx.reps;
  if (previous) {
    const working = previous.sets.filter((set) => set.completed && !set.warmup);
    if (working.length) {
      const worst = Math.min(...working.map((set) => set.reps));
      const used = working[working.length - 1]?.weightLb ?? weight;
      const efforts = working.map((set) => set.rpe).filter((value): value is number => typeof value === "number");
      const effort = efforts.length ? efforts.reduce((sum, value) => sum + value, 0) / efforts.length : null;
      const target = previous.targetReps || rx.reps;
      const hit = worst >= target;
      weight = used;
      reps = target;
      if (exercise.metric === "sec") {
        if (hit && (effort == null || effort <= 8)) reps = Math.min(90, target + 5);
        else if (!hit) reps = Math.max(20, target - 5);
      } else if (hit && (effort == null || effort <= 7.5)) {
        if (used <= 0 && exercise.stepLb > 0 && target >= 12) {
          weight = roundWeight(exercise.stepLb, exercise.stepLb, profile.units);
          reps = rx.reps;
        } else if (used <= 0) {
          reps = Math.min(20, target + 1);
        } else if (exercise.stepLb > used * BIG_JUMP && worst < rx.reps + EXTRA_REPS && (effort == null || effort > 5)) {
          reps = Math.min(rx.reps + EXTRA_REPS, target + 2);
        } else {
          weight = roundWeight(used + exercise.stepLb, exercise.stepLb, profile.units);
          reps = Math.min(target, rx.reps);
        }
      } else if (!hit) {
        const miss = target - worst;
        if (used > 0 && miss >= 2) weight = roundWeight(Math.max(0, used - exercise.stepLb * 2), exercise.stepLb, profile.units);
        else if (used > 0) weight = roundWeight(Math.max(0, used - exercise.stepLb), exercise.stepLb, profile.units);
        else reps = Math.max(3, target - 1);
      }
    }
  }
  if (deload && weight > 0) weight = roundWeight(weight * 0.9, exercise.stepLb || 5, profile.units);
  if (restriction === "light" && weight > 0) weight = roundWeight(weight * 0.85, exercise.stepLb || 5, profile.units);
  if (restriction === "test") {
    if (weight > 0) weight = roundWeight(weight * 0.6, exercise.stepLb || 5, profile.units);
    reps = exercise.metric === "sec" ? Math.max(20, Math.round(reps * 0.6)) : Math.max(5, reps - 2);
  }
  return { weightLb: Math.max(0, weight), reps };
}

export function makeEntry(
  exercise: Exercise,
  profile: Profile,
  history: Workout[],
  deload: boolean,
  restriction: Restriction = "ok",
  ease = false,
): WorkoutEntry {
  const suggestion = suggest(exercise, profile, history, deload, restriction);
  if (ease && suggestion.weightLb > 0) suggestion.weightLb = roundWeight(suggestion.weightLb * RIDE_LOAD, exercise.stepLb || 5, profile.units);
  const rx = prescription(exercise, profile.goal, deload);
  const sets: SetPlan[] = [];
  const usualSets = restriction === "test" ? 2 : restriction === "light" ? Math.min(3, rx.sets) : rx.sets;
  const workingSets = ease ? Math.max(2, usualSets - RIDE_SETS_OFF) : usualSets;
  const heavyEnough = suggestion.weightLb >= (profile.units === "kg" ? 30 / KG_PER_LB : 65);
  if (
    restriction !== "test" &&
    exercise.compound &&
    exercise.metric === "reps" &&
    exercise.kit !== "bodyweight" &&
    exercise.kit !== "band" &&
    heavyEnough
  ) {
    [0.55, 0.78].forEach((portion, index) => {
      const warm = roundWeight(suggestion.weightLb * portion, exercise.stepLb, profile.units);
      if (warm > 0 && warm < suggestion.weightLb - 0.4) {
        sets.push({
          id: crypto.randomUUID(),
          weightLb: warm,
          reps: index === 0 ? 8 : 4,
          warmup: true,
          completed: false,
          restSec: 45,
        });
      }
    });
  }
  for (let i = 0; i < workingSets; i++) {
    sets.push({
      id: crypto.randomUUID(),
      weightLb: suggestion.weightLb,
      reps: suggestion.reps,
      warmup: false,
      completed: false,
      restSec: rx.rest,
    });
  }
  return { exerciseId: exercise.id, targetReps: suggestion.reps, sets, ...(ease ? { eased: true } : {}) };
}

function matches(exercise: Exercise, slot: Slot, used: Set<string>) {
  if (used.has(exercise.id)) return false;
  if (slot.patterns && !slot.patterns.includes(exercise.pattern)) return false;
  if (slot.muscles && !exercise.primary.some((muscle) => slot.muscles?.includes(muscle))) return false;
  if (slot.compound !== undefined && exercise.compound !== slot.compound) return false;
  return true;
}

function focusOptions(profile: Profile, focus: Focus, injuries: Injury[]): number {
  const muscles = FOCUS_MUSCLES[focus];
  return CATALOG.filter(
    (exercise) =>
      canDo(exercise, profile) &&
      levelOk(exercise, profile) &&
      restrictionFor(exercise, injuries) !== "avoid" &&
      exercise.primary.some((muscle) => muscles.includes(muscle)),
  ).length;
}

function injuryTouchesSession(profile: Profile, focus: Focus, injuries: Injury[], entries: WorkoutEntry[]): boolean {
  if (!injuries.some((injury) => injury.phase !== "clear")) return false;
  if (
    entries.some((entry) => {
      const exercise = getExercise(entry.exerciseId);
      return exercise ? restrictionFor(exercise, injuries) !== "ok" : false;
    })
  ) {
    return true;
  }
  const muscles = FOCUS_MUSCLES[focus];
  return CATALOG.some(
    (exercise) =>
      canDo(exercise, profile) &&
      levelOk(exercise, profile) &&
      exercise.primary.some((muscle) => muscles.includes(muscle)) &&
      restrictionFor(exercise, injuries) === "avoid",
  );
}

export function buildWorkout(
  profile: Profile,
  history: Workout[],
  now: Date,
  nonce: number,
  injuries: Injury[] = [],
  cardio: CardioLog[] = [],
  ignoredRides: readonly string[] = [],
): Workout {
  const ride = rideInTheWay(cardio, now, ignoredRides);
  const decision = chooseFocus(profile, history, now, cardio, ride);
  let waiting = decision.waiting;
  let focus = decision.focus;
  let baseReason = decision.reason;
  if (injuries.some((injury) => injury.phase !== "clear") && focusOptions(profile, focus, injuries) < 5) {
    const rotation = profile.split === "auto" ? autoRotation(profile.daysPerWeek) : ROTATIONS[profile.split];
    const better = [...rotation].sort((a, b) => focusOptions(profile, b, injuries) - focusOptions(profile, a, injuries))[0];
    if (better && focusOptions(profile, better, injuries) >= focusOptions(profile, focus, injuries) + 3) {
      focus = better;
      waiting = undefined;
      baseReason = `${FOCUS_LABEL[better]} keeps today's work off the injury.`;
    }
  }
  const focusMuscles = FOCUS_MUSCLES[focus];
  const deload = average(focusMuscles.map((muscle) => decision.fresh[muscle] ?? 100)) < 42;
  const rehab = buildRehab(injuries, profile.equipment);
  // Three or more rehab moves take about as long as one lift, so the session gives one up to stay on time.
  const count = Math.max(3, exerciseCount(profile, deload) - (rehab.length >= 3 ? 1 : 0));
  const pool = CATALOG.filter(
    (exercise) => canDo(exercise, profile) && levelOk(exercise, profile) && restrictionFor(exercise, injuries) !== "avoid",
  );
  const recent = new Set(history.slice(-3).flatMap((workout) => workout.entries.map((entry) => entry.exerciseId)));
  const previousIds = new Set(history[history.length - 1]?.entries.map((entry) => entry.exerciseId) ?? []);
  const used = new Set<string>();
  const lead = focusMuscles[0];

  const rank = (exercise: Exercise) => {
    let score = 0;
    const restriction = restrictionFor(exercise, injuries);
    if (restriction === "test") score += 40;
    if (restriction === "light") score -= 2;
    if (!suitsPerson(exercise, profile, history)) score -= 30;
    if (!recent.has(exercise.id)) score += 5;
    if (previousIds.has(exercise.id)) score -= 7;
    if (exercise.level === profile.level) score += 1;
    if (exercise.primary.some((muscle) => focusMuscles.includes(muscle))) score += 2;
    if (lead && exercise.primary.includes(lead)) score += 3;
    if (profile.goal === "strength" && exercise.kit === "barbell" && exercise.compound) score += 4;
    if (profile.level === "beginner" && (exercise.kit === "machine" || exercise.kit === "dumbbell")) score += 2;
    const hasLoadedKit = profile.equipment.some((kit) => kit === "barbell" || kit === "dumbbell" || kit === "machine" || kit === "kettlebell");
    if (hasLoadedKit && (exercise.kit === "bodyweight" || exercise.kit === "band") && exercise.compound) score -= 8;
    if (exercise.compound && exercise.baseLb > 0) score += Math.min(3, Math.floor(exercise.baseLb / 60));
    score += hash(`${exercise.id}:${nonce}`) % 4;
    return score;
  };

  const entries: WorkoutEntry[] = [];
  // Tired legs already get a shorter, lighter session, so the ride doesn't take off more.
  const ease = (exercise: Exercise) => Boolean(ride) && !deload && isLegLift(exercise);
  let testing = false;
  // One test a session. Two at once would not say which one the injury minded.
  const allowed = (exercise: Exercise) => !testing || restrictionFor(exercise, injuries) !== "test";
  for (const slot of SLOTS[focus].slice(0, count)) {
    const pick = pool
      .filter((exercise) => matches(exercise, slot, used) && allowed(exercise))
      .sort((a, b) => rank(b) - rank(a))[0];
    if (!pick) continue;
    used.add(pick.id);
    if (restrictionFor(pick, injuries) === "test") testing = true;
    entries.push(makeEntry(pick, profile, history, deload, restrictionFor(pick, injuries), ease(pick)));
  }

  while (entries.length < Math.min(3, count)) {
    const extra = pool
      .filter(
        (exercise) => !used.has(exercise.id) && allowed(exercise) && exercise.primary.some((muscle) => focusMuscles.includes(muscle)),
      )
      .sort((a, b) => rank(b) - rank(a))[0];
    if (!extra) break;
    used.add(extra.id);
    if (restrictionFor(extra, injuries) === "test") testing = true;
    entries.push(makeEntry(extra, profile, history, deload, restrictionFor(extra, injuries), ease(extra)));
  }

  const goalWord = profile.goal === "fitness" ? "Conditioning" : profile.goal[0]!.toUpperCase() + profile.goal.slice(1);
  const clause = injuryTouchesSession(profile, focus, injuries, entries)
    ? injuryClause(injuries, entries.map((entry) => entry.exerciseId))
    : null;
  const eased = entries.some((entry) => entry.eased);
  if (ride && eased) baseReason = `Leg lifts are 10% lighter with a set fewer, because your ${rideName(ride)} was hard. They go back up after a day.`;
  const main = deload ? "Shortened today. Those muscles are still fatigued." : baseReason;
  // An injury leads, and a ride that changed the plan still gets its say.
  const reason = clause ? (waiting || eased ? `${clause} ${main}` : clause) : main;

  return {
    id: crypto.randomUUID(),
    status: "planned",
    focus,
    title: `${FOCUS_LABEL[focus]} · ${goalWord}`,
    reason,
    deload,
    createdAt: now.toISOString(),
    entries: [...rehab, ...entries],
    prs: [],
    loads: LOADS,
    ...(ride && (waiting || eased)
      ? { ride: { logId: ride.id, until: rideClears(ride).toISOString(), effect: waiting ? ("moved" as const) : ("lighter" as const), ...(waiting ? { from: waiting } : {}) } }
      : {}),
  };
}

export function estimateMinutes(workout: Workout): number {
  let seconds = 0;
  for (const entry of workout.entries) {
    const otherSide = getExercise(entry.exerciseId)?.perSide ? 35 : 0;
    entry.sets.forEach((set, index) => {
      seconds += (set.warmup ? 40 : 50) + otherSide;
      seconds += index < entry.sets.length - 1 ? set.restSec : 25;
    });
  }
  return Math.max(1, Math.round(seconds / 60));
}

export function workoutVolumeLb(workout: Workout): number {
  let total = 0;
  for (const entry of workout.entries) {
    const exercise = getExercise(entry.exerciseId);
    if (!exercise || exercise.metric === "sec") continue;
    for (const set of entry.sets) {
      if (!set.completed || set.warmup) continue;
      total += set.weightLb * set.reps * (exercise.load === "each" ? 2 : 1);
    }
  }
  return total;
}

export function epley(weight: number, reps: number): number {
  return weight * (1 + reps / 30);
}

export function bestSetE1rm(exercise: Exercise, sets: SetPlan[], bodyWeightLb?: number): number | null {
  if (exercise.rehab) return null;
  let best: number | null = null;
  for (const set of sets) {
    if (!set.completed || set.warmup || exercise.metric === "sec") continue;
    if (set.reps < 1 || set.reps > 12) continue;
    const load = exercise.kit === "bodyweight" ? (bodyWeightLb ?? 0) + set.weightLb : set.weightLb;
    if (!(load > 0)) continue;
    const estimate = epley(load, set.reps);
    if (best == null || estimate > best) best = estimate;
  }
  return best;
}

export function detectPrs(history: Workout[], workout: Workout, bodyWeightLb?: number): PersonalRecord[] {
  const prs: PersonalRecord[] = [];
  for (const entry of workout.entries) {
    const exercise = getExercise(entry.exerciseId);
    if (!exercise) continue;
    const next = bestSetE1rm(exercise, entry.sets, bodyWeightLb);
    if (next == null) continue;
    let prev: number | null = null;
    for (const past of history) {
      const old = past.entries.find((item) => item.exerciseId === entry.exerciseId);
      if (!old) continue;
      const estimate = bestSetE1rm(exercise, old.sets, bodyWeightLb);
      if (estimate != null && (prev == null || estimate > prev)) prev = estimate;
    }
    if (prev != null && next > prev + 0.5) prs.push({ exerciseId: entry.exerciseId, e1rmLb: next, prevLb: prev });
  }
  return prs;
}

export function alternatives(exercise: Exercise, profile: Profile, exclude: string[], injuries: Injury[] = []): Exercise[] {
  return CATALOG.filter(
    (other) =>
      other.id !== exercise.id &&
      !exclude.includes(other.id) &&
      canDo(other, profile) &&
      levelOk(other, profile) &&
      restrictionFor(other, injuries) !== "avoid" &&
      other.primary.some((muscle) => exercise.primary.includes(muscle)),
  )
    .sort(
      (a, b) =>
        Number(restrictionFor(a, injuries) === "light") - Number(restrictionFor(b, injuries) === "light") ||
        Number(b.pattern === exercise.pattern) - Number(a.pattern === exercise.pattern) ||
        a.name.localeCompare(b.name),
    )
    .slice(0, 10);
}

export function plateBreakdown(weightLb: number, units: Units): { bar: number; plates: number[] } | null {
  const bar = units === "lb" ? 45 : 20;
  const display = toDisplay(weightLb, units);
  if (display < bar - 0.25) return null;
  const plates = units === "lb" ? [45, 35, 25, 10, 5, 2.5] : [25, 20, 15, 10, 5, 2.5, 1.25];
  let remain = (display - bar) / 2;
  const out: number[] = [];
  for (const plate of plates) {
    while (remain + 0.05 >= plate && out.length < 10) {
      out.push(plate);
      remain -= plate;
    }
  }
  return { bar, plates: out };
}

export function chartWeeks(history: Workout[], units: Units, weeks: number, now: Date) {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const rows: { label: string; volume: number; sessions: number }[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const weekStart = addWeeks(start, -i);
    const weekEnd = addWeeks(weekStart, 1);
    const sessions = history.filter((workout) => {
      if (!workout.finishedAt) return false;
      const when = new Date(workout.finishedAt);
      return when >= weekStart && when < weekEnd;
    });
    const volumeLb = sessions.reduce((sum, workout) => sum + workoutVolumeLb(workout), 0);
    rows.push({
      label: format(weekStart, "MMM d"),
      volume: Math.round(toDisplay(volumeLb, units)),
      sessions: sessions.length,
    });
  }
  return rows;
}

export function topLifts(history: Workout[], limit = 4): string[] {
  const counts = new Map<string, number>();
  for (const workout of history) {
    for (const entry of workout.entries) {
      const exercise = getExercise(entry.exerciseId);
      if (!exercise?.compound || exercise.metric === "sec") continue;
      if (!entry.sets.some((set) => set.completed && !set.warmup && set.weightLb > 0)) continue;
      counts.set(entry.exerciseId, (counts.get(entry.exerciseId) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([id]) => id);
}

export function e1rmSeries(history: Workout[], exerciseId: string, units: Units, bodyWeightLb?: number) {
  const exercise = getExercise(exerciseId);
  if (!exercise) return [];
  const rows: { label: string; e1rm: number }[] = [];
  for (const workout of history) {
    if (!workout.finishedAt) continue;
    const entry = workout.entries.find((item) => item.exerciseId === exerciseId);
    if (!entry) continue;
    const best = bestSetE1rm(exercise, entry.sets, bodyWeightLb);
    if (best == null) continue;
    rows.push({ label: format(new Date(workout.finishedAt), "MMM d"), e1rm: Math.round(toDisplay(best, units)) });
  }
  return rows;
}

export function weekStreak(history: Workout[], goalDays: number, now: Date): number {
  const goal = Math.max(1, goalDays);
  const count = (weekStart: Date) =>
    history.filter((workout) => {
      if (!workout.finishedAt || !hasLifting(workout)) return false;
      const when = new Date(workout.finishedAt);
      return when >= weekStart && when < addDays(weekStart, 7);
    }).length;
  let cursor = startOfWeek(now, { weekStartsOn: 1 });
  if (count(cursor) < goal) cursor = addDays(cursor, -7);
  let streak = 0;
  while (count(cursor) >= goal && streak < 104) {
    streak += 1;
    cursor = addDays(cursor, -7);
  }
  return streak;
}

export function sessionsThisWeek(history: Workout[], now: Date): number {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  return history.filter((workout) => workout.finishedAt && hasLifting(workout) && new Date(workout.finishedAt) >= start).length;
}

export function isTrainingDay(profile: Profile, date: Date): boolean {
  return profile.trainingDays.includes(date.getDay());
}

export function formatClock(ms: number): string {
  const seconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(seconds / 60);
  const rest = seconds % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}

export function formatDuration(totalSeconds: number): string {
  const minutes = Math.max(0, Math.round(totalSeconds / 60));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m`;
}

export function plateLabel(plate: number): string {
  return Number.isInteger(plate) ? String(plate) : String(plate);
}
