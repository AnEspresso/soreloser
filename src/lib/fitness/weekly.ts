import { addWeeks, startOfWeek } from "date-fns";
import { classShare, type CardioLog } from "./cardio.ts";
import { getExercise } from "./catalog.ts";
import { activeInjuries, trainingMuscle, type Injury } from "./injuries.ts";
import { MUSCLE_ORDER, type Goal, type Muscle, type Workout } from "./types.ts";

/**
 * Weekly set targets for each muscle, from the American College of Sports Medicine's 2026 position stand:
 * at least 10 sets a week for muscle size; for strength, 2 to 3 sets an exercise, at least twice a week;
 * and for everyone, every major muscle at least twice a week. The 6 and the 4 are that last advice
 * multiplied out: 3 sets twice, and 2 sets twice.
 */
export const SET_TARGET: Record<Goal, number> = { hypertrophy: 10, strength: 6, athletic: 6, fitness: 4 };

export const SET_SOURCE = {
  title: "Resistance Training Guidelines Update, 2026",
  org: "American College of Sports Medicine",
  url: "https://acsm.org/resistance-training-guidelines-update-2026/",
};

export function targetNote(goal: Goal): string {
  if (goal === "hypertrophy") return "The target is 10 sets a muscle, the weekly amount linked to muscle growth.";
  if (goal === "fitness") return "The target is 4 sets a muscle: 2 sets, twice a week.";
  return "The target is 6 sets a muscle: 3 sets, twice a week.";
}

export interface MuscleWeek {
  muscle: Muscle;
  /** Hard sets. A lift counts 1 for the muscles it's for and half for the ones that help. */
  sets: number;
  /** Days this week with a set for it. */
  days: number;
  /** Minutes in classes that work this muscle. Kept apart, because riding and lifting don't build the same way. */
  classMinutes: number;
  /** An injury to this muscle is holding its work back, so a low number is on purpose. */
  resting: boolean;
}

/** A muscle has to be at least this much of a class, in percent, for the class to be listed beside it. */
const CLASS_SHARE = 10;

export function muscleWeek(history: Workout[], cardio: CardioLog[], injuries: Injury[], now: Date): MuscleWeek[] {
  const start = startOfWeek(now, { weekStartsOn: 1 });
  const end = addWeeks(start, 1);
  const inside = (at: string | undefined) => {
    if (!at) return false;
    const when = new Date(at);
    return when >= start && when < end;
  };
  const sets = new Map<Muscle, number>();
  const days = new Map<Muscle, Set<string>>();
  const minutes = new Map<Muscle, number>();
  const add = (map: Map<Muscle, number>, muscle: Muscle, value: number) => map.set(muscle, (map.get(muscle) ?? 0) + value);

  for (const workout of history) {
    if (!inside(workout.finishedAt)) continue;
    const day = new Date(workout.finishedAt!).toDateString();
    for (const entry of workout.entries) {
      const exercise = getExercise(entry.exerciseId);
      if (!exercise || exercise.rehab || entry.rehabFor) continue;
      const done = entry.sets.filter((set) => set.completed && !set.warmup).length;
      if (!done) continue;
      for (const muscle of exercise.primary) {
        add(sets, muscle, done);
        days.set(muscle, (days.get(muscle) ?? new Set()).add(day));
      }
      for (const muscle of exercise.secondary) add(sets, muscle, done / 2);
    }
  }
  for (const log of cardio) {
    if (!inside(log.at)) continue;
    for (const [muscle, share] of Object.entries(classShare(log)) as [Muscle, number][]) {
      if (share >= CLASS_SHARE) add(minutes, muscle, log.minutes);
    }
  }
  const hurt = new Set(activeInjuries(injuries).map((injury) => trainingMuscle(injury.region)));
  return MUSCLE_ORDER.map((muscle) => ({
    muscle,
    sets: sets.get(muscle) ?? 0,
    days: days.get(muscle)?.size ?? 0,
    classMinutes: minutes.get(muscle) ?? 0,
    resting: hurt.has(muscle),
  }));
}

/** Where to put the next sets: the furthest behind first, leaving out what an injury is resting. */
export function mostBehind(week: MuscleWeek[], target: number): Muscle[] {
  return week
    .filter((row) => !row.resting && row.sets < target)
    .sort((a, b) => a.sets - b.sets)
    .map((row) => row.muscle);
}

export function formatSets(sets: number): string {
  return Number.isInteger(sets) ? String(sets) : sets.toFixed(1);
}
