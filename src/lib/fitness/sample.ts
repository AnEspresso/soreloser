import { addDays, setHours, startOfDay, startOfWeek } from "date-fns";
import { getExercise } from "./catalog.ts";
import { epley, preset } from "./engine.ts";
import type { BodyLog, Profile, SetPlan, Workout, WorkoutEntry } from "./types.ts";

function completedSet(weightLb: number, reps: number, warmup: boolean): SetPlan {
  return {
    id: crypto.randomUUID(),
    weightLb: Math.round(weightLb),
    reps,
    warmup,
    completed: true,
    restSec: warmup ? 45 : 90,
    rpe: warmup ? undefined : 8,
  };
}

function entry(id: string, weightLb: number, reps: number, sets: number, warmup: boolean): WorkoutEntry {
  const exercise = getExercise(id);
  const plan: SetPlan[] = [];
  if (warmup && exercise?.compound && weightLb > 80) {
    plan.push(completedSet(weightLb * 0.55, 8, true));
    plan.push(completedSet(weightLb * 0.75, 4, true));
  }
  for (let index = 0; index < sets; index++) plan.push(completedSet(weightLb, reps, false));
  return { exerciseId: id, targetReps: reps, sets: plan };
}

export function sampleProfile(now: Date): Profile {
  return {
    name: "",
    goal: "hypertrophy",
    level: "intermediate",
    daysPerWeek: 4,
    minutes: 60,
    split: "upper-lower",
    ...preset("gym"),
    units: "lb",
    trainingDays: [1, 2, 4, 5],
    sex: "male",
    heightIn: 70,
    bodyWeightLb: 178,
    onboardedAt: now.toISOString(),
  };
}

export function buildSample(now: Date): { history: Workout[]; bodyLog: BodyLog[] } {
  const history: Workout[] = [];
  const bodyLog: BodyLog[] = [];
  const today = startOfDay(now);
  const origin = startOfWeek(addDays(today, -7 * 8), { weekStartsOn: 1 });
  const best = new Map<string, number>();
  const offsets = [0, 1, 3, 4];

  for (let week = 0; week < 8; week++) {
    const factor = 1 + (week === 4 ? 2 : week) * 0.03;
    offsets.forEach((offset, index) => {
      const date = setHours(addDays(addDays(origin, week * 7), offset), 18);
      if (date >= today) return;
      const upper = index % 2 === 0;
      const exercises = upper
        ? [
            entry("bb-bench", 135 * factor, 8, 4, true),
            entry("bb-row", 115 * factor, 8, 4, true),
            entry("bb-ohp", 75 * factor, 8, 3, true),
            entry("cable-pulldown", 90 * factor, 10, 3, false),
            entry("db-lateral", 15 + Math.floor(week / 2) * 2.5, 12, 3, false),
            entry("db-curl", 25 + Math.floor(week / 2) * 2.5, 12, 3, false),
          ]
        : [
            entry("bb-squat", 165 * factor, 8, 4, true),
            entry("bb-rdl", 135 * factor, 8, 3, true),
            entry("mach-legpress", 230 + week * 10, 10, 3, false),
            entry("mach-curl", 70 + week * 5, 12, 3, false),
            entry("mach-calf", 80 + week * 5, 12, 3, false),
            entry("bw-plank", 0, 40 + week * 5, 3, false),
          ];
      const prs: Workout["prs"] = [];
      for (const item of exercises) {
        const exercise = getExercise(item.exerciseId);
        if (!exercise || exercise.metric === "sec") continue;
        const top = item.sets.filter((set) => !set.warmup).at(-1);
        if (!top || top.weightLb <= 0) continue;
        const estimate = epley(top.weightLb, top.reps);
        const prev = best.get(item.exerciseId);
        if (prev != null && estimate > prev + 0.5) {
          prs.push({ exerciseId: item.exerciseId, e1rmLb: estimate, prevLb: prev });
        }
        if (prev == null || estimate > prev) best.set(item.exerciseId, estimate);
      }
      const started = new Date(date.getTime() - 52 * 60 * 1000);
      history.push({
        id: `sample-${week}-${index}`,
        status: "done",
        focus: upper ? "upper" : "lower",
        title: upper ? "Upper · Hypertrophy" : "Lower · Hypertrophy",
        reason: "Sample training",
        deload: week === 4,
        createdAt: started.toISOString(),
        startedAt: started.toISOString(),
        finishedAt: date.toISOString(),
        durationSec: 52 * 60,
        entries: exercises,
        prs,
      });
    });
    const monday = addDays(origin, week * 7);
    if (monday < today) {
      bodyLog.push({ at: monday.toISOString(), weightLb: 172 + week * 0.75 });
    }
  }

  const yesterday = setHours(addDays(today, -1), 18);
  const trimmed = history.filter((workout) => workout.finishedAt && new Date(workout.finishedAt).getTime() < yesterday.getTime());
  const started = new Date(yesterday.getTime() - 52 * 60 * 1000);
  trimmed.push({
    id: "sample-bss",
    status: "done",
    focus: "lower",
    title: "Lower · Hypertrophy",
    reason: "Sample training",
    deload: false,
    createdAt: started.toISOString(),
    startedAt: started.toISOString(),
    finishedAt: yesterday.toISOString(),
    durationSec: 52 * 60,
    entries: [
      entry("bb-squat", 185, 8, 4, true),
      entry("db-split", 35, 8, 3, false),
      entry("bb-rdl", 155, 8, 3, true),
      entry("mach-curl", 90, 12, 3, false),
      entry("mach-calf", 120, 12, 3, false),
    ],
    prs: [],
  });

  return { history: trimmed, bodyLog };
}
