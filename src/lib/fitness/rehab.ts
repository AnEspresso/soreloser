import { getExercise } from "./catalog.ts";
import {
  activeInjuries,
  injuryTitle,
  isMuscleSite,
  restrictionFor,
  type Injury,
  type Phase,
  type Site,
} from "./injuries.ts";
import type { Exercise, Kit, WorkoutEntry } from "./types.ts";

type LivePhase = Exclude<Phase, "clear">;

/**
 * Which moves suit which phase, best first. "out" is gentle motion and light holds, "careful" is easy
 * strengthening, "test" is the harder end before normal training. Extra ids are stand-ins for when a
 * band is missing or a second injury rules a move out.
 */
const PROGRAMS: Record<Site, Record<LivePhase, string[]>> = {
  knee: {
    out: ["quad-set", "slr", "clamshell"],
    careful: ["slr", "hip-abduction", "clamshell", "quad-set"],
    test: ["half-squat", "hip-abduction", "balance", "slr"],
  },
  hip: {
    out: ["clamshell", "glute-set", "brace"],
    careful: ["clamshell", "prone-hip-extension", "hip-abduction", "bridge"],
    test: ["hip-abduction", "hip-adduction", "bridge", "balance"],
  },
  ankle: {
    out: ["ankle-alphabet", "towel-curl", "ankle-pump"],
    careful: ["band-ankle", "heel-raise", "ankle-alphabet", "seated-heel-raise"],
    test: ["heel-raise", "balance", "band-ankle"],
  },
  "low-back": {
    out: ["brace", "pelvic-tilt"],
    careful: ["bird-dog", "bridge", "brace", "pelvic-tilt"],
    test: ["bird-dog", "side-plank", "bridge", "brace"],
  },
  shoulder: {
    out: ["pendulum", "scapula-set"],
    careful: ["band-er", "band-row", "scapula-set", "side-er"],
    test: ["band-er", "band-ir", "band-row", "side-er", "prone-raise"],
  },
  elbow: {
    out: ["wrist-ext-stretch", "wrist-flex-stretch"],
    careful: ["wrist-raise", "wrist-curl", "ball-squeeze", "wrist-flex-stretch"],
    test: ["wrist-raise", "wrist-curl", "forearm-turn", "ball-squeeze"],
  },
  wrist: {
    out: ["ball-squeeze", "forearm-turn"],
    careful: ["band-wrist-ext", "band-wrist-flex", "wrist-raise", "wrist-curl", "ball-squeeze"],
    test: ["band-wrist-ext", "band-wrist-flex", "forearm-turn", "wrist-raise", "wrist-curl"],
  },
  hamstring: {
    out: ["hamstring-set", "glute-set", "brace"],
    careful: ["prone-curl", "bridge", "standing-hip-extension", "hamstring-set"],
    test: ["hamstring-slider", "single-bridge", "balance", "bridge"],
  },
  quad: {
    out: ["quad-set", "glute-set"],
    careful: ["quad-set", "slr", "clamshell"],
    test: ["half-squat", "leg-extension", "slr", "balance"],
  },
  calf: {
    out: ["ankle-pump", "seated-heel-raise"],
    careful: ["heel-raise", "bent-heel-raise", "seated-heel-raise"],
    test: ["step-heel-raise", "bent-heel-raise", "balance"],
  },
  groin: {
    out: ["adductor-squeeze", "brace"],
    careful: ["adductor-squeeze", "hip-adduction", "bridge", "brace"],
    test: ["hip-adduction", "short-copenhagen", "balance", "adductor-squeeze"],
  },
  glute: {
    out: ["glute-set", "hip-rotator-stretch"],
    careful: ["bridge", "clamshell", "hip-rotator-stretch"],
    test: ["single-bridge", "hip-abduction", "bridge"],
  },
  abs: {
    out: ["pelvic-tilt", "brace"],
    careful: ["brace", "bird-dog", "pelvic-tilt"],
    test: ["curl-up", "side-plank", "bird-dog"],
  },
  pec: {
    out: ["pendulum", "scapula-set"],
    careful: ["wall-pushup", "band-er", "scapula-set", "side-er"],
    test: ["raised-pushup", "band-ir", "band-er", "side-er"],
  },
  lat: {
    out: ["upper-back-stretch", "scapula-set"],
    careful: ["scapula-set", "band-row", "upper-back-stretch", "prone-raise"],
    test: ["band-row", "prone-raise", "scapula-set"],
  },
  trap: {
    out: ["neck-turn", "blade-squeeze"],
    careful: ["chin-tuck", "blade-squeeze", "neck-turn"],
    test: ["chin-tuck", "neck-isometric", "band-row", "blade-squeeze"],
  },
  delt: {
    out: ["pendulum", "scapula-set"],
    careful: ["band-er", "scapula-set", "side-er"],
    test: ["prone-raise", "band-er", "band-row", "side-er"],
  },
  bicep: {
    out: ["elbow-bend", "scapula-set"],
    careful: ["band-curl", "band-supination", "light-curl", "elbow-bend"],
    test: ["band-curl", "band-supination", "light-curl", "band-row"],
  },
  tricep: {
    out: ["elbow-bend", "scapula-set"],
    careful: ["band-triceps", "wall-pushup", "elbow-bend"],
    test: ["band-triceps", "chair-pushup", "wall-pushup", "raised-pushup"],
  },
};

const PER_INJURY: Record<LivePhase, number> = { out: 2, careful: 3, test: 3 };
const MAX_REHAB = 5;

/** At this pain and above, rehab waits and the app points to a professional instead. */
export const REHAB_PAIN_LIMIT = 6;

/** Points gained since the check before. Zero or less is steady or better. */
export function painRise(injury: Injury): number {
  const last = injury.checks[injury.checks.length - 1];
  const before = injury.checks[injury.checks.length - 2];
  return last && before ? last.pain - before.pain : 0;
}

/** Why rehab is on hold for this injury, or null when it can go ahead. */
export function rehabHold(injury: Injury): "off" | "severe" | "rising" | null {
  if (injury.rehab === false) return "off";
  if (injury.pain >= REHAB_PAIN_LIMIT) return "severe";
  if (painRise(injury) >= 2) return "rising";
  return null;
}

/** A line to show next to an injury that needs more than an app. */
export function painWarning(injury: Injury): string | null {
  if (injury.phase === "clear") return null;
  if (injury.pain >= REHAB_PAIN_LIMIT) return `Pain is ${injury.pain} of 10. Rehab moves wait, and it is worth having a doctor or physical therapist look at it.`;
  const rise = painRise(injury);
  if (rise >= 2) return "Pain has gone up. Rehab moves wait until it settles. If it keeps climbing, see a doctor or physical therapist.";
  if (rise === 1) return "Pain is up a little. Ease off, and see a doctor or physical therapist if it keeps climbing.";
  return null;
}

function hasKit(exercise: Exercise, equipment: Kit[]): boolean {
  return exercise.kit === "bodyweight" || equipment.includes(exercise.kit);
}

/** The moves an injury's phase calls for, given what the person owns and whatever else is hurt. */
export function rehabMovesFor(injury: Injury, equipment: Kit[], injuries: Injury[] = [injury]): Exercise[] {
  if (injury.phase === "clear") return [];
  const others = activeInjuries(injuries).filter((item) => item.id !== injury.id && item.region !== injury.region);
  // Another injury blocks a move that really loads it, whatever its phase.
  const clash = (exercise: Exercise) =>
    others.some((other) => {
      const load = exercise.rehab?.loads[other.region] ?? 0;
      return load >= 2 || (load === 1 && other.phase === "out" && other.pain >= REHAB_PAIN_LIMIT);
    });
  return PROGRAMS[injury.region][injury.phase]
    .map((id) => getExercise(`rehab-${id}`))
    .filter((exercise): exercise is Exercise => Boolean(exercise))
    .filter((exercise) => hasKit(exercise, equipment) && !clash(exercise))
    .slice(0, PER_INJURY[injury.phase]);
}

function rehabEntry(exercise: Exercise, injury: Injury): WorkoutEntry {
  const info = exercise.rehab!;
  return {
    exerciseId: exercise.id,
    targetReps: info.reps,
    rehabFor: injuryTitle(injury),
    sets: Array.from({ length: info.sets }, () => ({
      id: crypto.randomUUID(),
      weightLb: 0,
      reps: info.reps,
      warmup: false,
      completed: false,
      restSec: info.restSec,
    })),
  };
}

/** Rehab for every injury that is ready for it, worst first, one copy of each move. */
export function buildRehab(injuries: Injury[], equipment: Kit[]): WorkoutEntry[] {
  const rank: Record<LivePhase, number> = { out: 0, careful: 1, test: 2 };
  const ready = activeInjuries(injuries)
    .filter((injury) => rehabHold(injury) === null)
    .sort((a, b) => rank[a.phase as LivePhase] - rank[b.phase as LivePhase] || b.pain - a.pain);
  const queues = ready.map((injury) => ({ injury, moves: rehabMovesFor(injury, equipment, injuries) }));
  const used = new Set<string>();
  const entries: WorkoutEntry[] = [];
  // Take turns, so two injuries both get their most useful move before either gets a third.
  for (let round = 0; round < 3; round++) {
    for (const { injury, moves } of queues) {
      const next = moves[round];
      if (!next || used.has(next.id) || entries.length >= MAX_REHAB) continue;
      used.add(next.id);
      entries.push(rehabEntry(next, injury));
    }
  }
  return entries.sort((a, b) => order(a, queues) - order(b, queues));
}

function order(entry: WorkoutEntry, queues: { injury: Injury }[]): number {
  return queues.findIndex((queue) => injuryTitle(queue.injury) === entry.rehabFor);
}

const EMERGENCY: Partial<Record<Site, string>> = {
  "low-back":
    "Go to the ER for numbness around the genitals or anus, new trouble with your bladder or bowels, or weakness, tingling or numbness in both legs.",
  pec: "Chest pressure, shortness of breath, or pain spreading to the arm, back, neck or jaw is an emergency, not a strain. Call 911.",
  calf: "Calf swelling, warmth, redness or throbbing that doesn't fit the strain can be a blood clot. Get it checked the same day.",
};

/** When to stop using the app for this and see someone. Shown wherever an injury is logged or edited. */
export function seeSomeone(site: Site): string[] {
  const lines: string[] = [];
  const emergency = EMERGENCY[site];
  if (emergency) lines.push(emergency);
  lines.push(
    isMuscleSite(site)
      ? "See a doctor now for a pop with a gap or heavy bruising, a limb you can't move or put weight on, or one that turns cold, pale, numb or weak."
      : "See a doctor now for a joint that locks, gives way or looks out of place, can't take weight, or turns cold, pale, numb or weak.",
  );
  lines.push("Book a visit if pain is severe, getting worse, or not starting to improve after a couple of days of easing off.");
  return lines;
}

/** Used by the tests to keep every program complete. */
export function programIds(site: Site, phase: LivePhase): string[] {
  return PROGRAMS[site][phase].map((id) => `rehab-${id}`);
}

export function isBlocked(exercise: Exercise, injuries: Injury[]): boolean {
  return !exercise.rehab && restrictionFor(exercise, injuries) === "avoid";
}
