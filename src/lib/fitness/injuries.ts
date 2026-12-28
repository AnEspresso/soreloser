import { getExercise } from "./catalog.ts";
import type { Exercise, Muscle, Pattern, Workout } from "./types.ts";

export const REGIONS = ["knee", "hip", "ankle", "low-back", "shoulder", "elbow", "wrist"] as const;
export type Region = (typeof REGIONS)[number];

/** Muscles that get pulled or strained. Kept apart from the training muscles in types.ts, because some (groin, neck) have no training slot. */
export const MUSCLE_SITES = [
  "hamstring",
  "quad",
  "calf",
  "groin",
  "glute",
  "abs",
  "pec",
  "lat",
  "trap",
  "delt",
  "bicep",
  "tricep",
] as const;
export type MuscleSite = (typeof MUSCLE_SITES)[number];

/** Anywhere an injury can be: a joint or a muscle. */
export type Site = Region | MuscleSite;
export const SITES: readonly Site[] = [...REGIONS, ...MUSCLE_SITES];

export function isMuscleSite(site: Site): site is MuscleSite {
  return (MUSCLE_SITES as readonly string[]).includes(site);
}

export const SITE_LABEL: Record<Site, string> = {
  knee: "Knee",
  hip: "Hip",
  ankle: "Ankle",
  "low-back": "Low back",
  shoulder: "Shoulder",
  elbow: "Elbow",
  wrist: "Wrist",
  hamstring: "Hamstring",
  quad: "Quad",
  calf: "Calf",
  groin: "Groin",
  glute: "Glute",
  abs: "Abs",
  pec: "Chest muscle",
  lat: "Upper back",
  trap: "Neck and traps",
  delt: "Shoulder muscle",
  bicep: "Biceps",
  tricep: "Triceps",
};

export const SIDES = ["left", "right", "both"] as const;
export type Side = (typeof SIDES)[number];

export const SIDE_LABEL: Record<Side, string> = {
  left: "Left",
  right: "Right",
  both: "Both",
};

export const ONSETS = ["during", "later", "next-day", "crept", "outside"] as const;
export type Onset = (typeof ONSETS)[number];

export const ONSET_LABEL: Record<Onset, string> = {
  during: "During a set",
  later: "Later that day",
  "next-day": "The next day",
  crept: "It crept up",
  outside: "Outside the gym",
};

export const PHASES = ["out", "careful", "test", "clear"] as const;
export type Phase = (typeof PHASES)[number];

export const PHASE_LABEL: Record<Phase, string> = {
  out: "Out",
  careful: "Careful",
  test: "Test",
  clear: "Clear",
};

export type Restriction = "ok" | "light" | "test" | "avoid";

export interface PainCheck {
  at: string;
  pain: number;
}

export interface Injury {
  id: string;
  /** A joint or a muscle. The name stays "region" so injuries saved before muscles existed still load. */
  region: Site;
  side: Side;
  onset: Onset;
  phase: Phase;
  pain: number;
  noticedAt: string;
  suspectExerciseId?: string;
  suspectWorkoutId?: string;
  note: string;
  createdAt: string;
  checks: PainCheck[];
  /** Rehab moves are added to workouts unless this is false. Missing on older injuries, which counts as on. */
  rehab?: boolean;
}

export interface InjurySeed {
  region?: Site;
  onset?: Onset;
  workoutId?: string;
  exerciseId?: string;
}

const BY_ID: Record<string, Partial<Record<Region, number>>> = {
  "db-split": { knee: 3, hip: 2, ankle: 2 },
  "db-lunge": { knee: 3, hip: 2, ankle: 2 },
  "bw-lunge": { knee: 3, hip: 2, ankle: 2 },
  "mach-hack": { knee: 3, hip: 1 },
  "bb-front-squat": { knee: 2, ankle: 2, wrist: 2, hip: 1 },
  "bb-squat": { knee: 2, hip: 2, "low-back": 2, ankle: 1 },
  "db-goblet": { knee: 2, hip: 1, ankle: 1 },
  "kb-goblet": { knee: 2, hip: 1, ankle: 1 },
  "bw-squat": { knee: 2, hip: 1, ankle: 1 },
  "mach-legpress": { knee: 2, hip: 1 },
  "mach-extension": { knee: 2 },
  "bw-nordic": { knee: 2 },
  "band-squat": { knee: 2, hip: 1 },
  "bb-deadlift": { "low-back": 3, hip: 2, knee: 1 },
  "bb-rdl": { "low-back": 2, hip: 2, knee: 1 },
  "db-rdl": { "low-back": 2, hip: 2, knee: 1 },
  "kb-swing": { "low-back": 2, hip: 2, shoulder: 1 },
  "bb-row": { "low-back": 2, shoulder: 1, elbow: 1 },
  "bb-hip-thrust": { hip: 2 },
  "bw-bridge": { hip: 1 },
  "mach-hip-abd": { hip: 1 },
  "bb-ohp": { shoulder: 3, elbow: 1, "low-back": 1 },
  "db-press": { shoulder: 3, elbow: 1 },
  "bw-pike": { shoulder: 3 },
  "bw-dip": { shoulder: 3, elbow: 2, wrist: 1 },
  "bb-bench": { shoulder: 2, elbow: 1, wrist: 1 },
  "bb-incline": { shoulder: 2, elbow: 1 },
  "db-bench": { shoulder: 2, elbow: 1 },
  "db-incline": { shoulder: 2, elbow: 1 },
  "db-lateral": { shoulder: 2 },
  "cable-lateral": { shoulder: 2 },
  "mach-shoulder": { shoulder: 2, elbow: 1 },
  "bw-pullup": { shoulder: 2, elbow: 1 },
  "bw-chin": { elbow: 2, shoulder: 1 },
  "bb-close-grip": { elbow: 2, shoulder: 2, wrist: 1 },
  "db-tri-ext": { elbow: 2 },
  "cable-pushdown": { elbow: 2 },
  "db-curl": { elbow: 1, wrist: 1 },
  "bb-curl": { elbow: 1, wrist: 1 },
  "cable-curl": { elbow: 1 },
  "bw-pushup": { wrist: 2, shoulder: 1, elbow: 1 },
  "bb-calf": { ankle: 2, knee: 1 },
  "mach-calf": { ankle: 2, knee: 1 },
  "mach-curl": { knee: 1 },
  "db-fly": { shoulder: 3 },
  "cable-fly": { shoulder: 2 },
  "mach-pecdeck": { shoulder: 2 },
  "cable-pullover": { shoulder: 2 },
  "db-shrug": { shoulder: 1 },
  "db-rear-delt": { shoulder: 1 },
  "cable-face": { shoulder: 1 },
  "band-pullapart": { shoulder: 1 },
  "db-hammer": { elbow: 1, wrist: 1 },
};

const BY_PATTERN: Record<Pattern, Partial<Record<Region, number>>> = {
  lunge: { knee: 3, hip: 2, ankle: 2 },
  squat: { knee: 2, hip: 1, ankle: 1 },
  hinge: { "low-back": 2, hip: 2, knee: 1 },
  hpush: { shoulder: 2, elbow: 1, wrist: 1 },
  vpush: { shoulder: 3, elbow: 1 },
  hpull: { shoulder: 1, elbow: 1, "low-back": 1 },
  vpull: { shoulder: 2, elbow: 1 },
  iso: {},
  core: { "low-back": 1 },
};

/** Single-joint moves have no pattern to go by, so a custom one falls back to the muscle it works. */
const ISO_BY_MUSCLE: Record<Muscle, Partial<Record<Region, number>>> = {
  chest: { shoulder: 2 },
  back: { shoulder: 1 },
  shoulders: { shoulder: 2 },
  biceps: { elbow: 2, wrist: 1 },
  triceps: { elbow: 2 },
  traps: { shoulder: 1 },
  quads: { knee: 2 },
  hamstrings: { knee: 1 },
  glutes: { hip: 1 },
  calves: { ankle: 2 },
  core: { "low-back": 1 },
};

export function jointLoad(exercise: Exercise, region: Region): number {
  const specific = BY_ID[exercise.id]?.[region];
  if (specific != null) return specific;
  if (exercise.custom && exercise.pattern === "iso") {
    return Math.max(0, ...exercise.primary.map((muscle) => ISO_BY_MUSCLE[muscle][region] ?? 0));
  }
  return BY_PATTERN[exercise.pattern]?.[region] ?? 0;
}

/** The training muscle each injured muscle belongs to. Groin has none, so it runs on patterns and overrides. */
const TRAINING_MUSCLE: Partial<Record<MuscleSite, Muscle>> = {
  hamstring: "hamstrings",
  quad: "quads",
  calf: "calves",
  glute: "glutes",
  abs: "core",
  pec: "chest",
  lat: "back",
  trap: "traps",
  delt: "shoulders",
  bicep: "biceps",
  tricep: "triceps",
};

/**
 * Where the catalog's primary and secondary muscles miss real strain on a pulled muscle:
 * 3 = works it directly or under a loaded stretch, 2 = a real helper, 1 = barely.
 */
const MUSCLE_BY_ID: Record<string, Partial<Record<MuscleSite, number>>> = {
  "bb-squat": { hamstring: 1, trap: 1, calf: 1 },
  "bb-front-squat": { glute: 2 },
  "bb-deadlift": { glute: 3, quad: 2, abs: 2, trap: 2, groin: 2, lat: 2 },
  "bb-rdl": { abs: 1, trap: 1, groin: 1 },
  "db-rdl": { lat: 1, groin: 1 },
  "bb-hip-thrust": { groin: 1 },
  "bb-row": { hamstring: 2, abs: 1, trap: 1, delt: 1 },
  "bb-ohp": { trap: 2, abs: 2, pec: 1 },
  "db-press": { trap: 2 },
  "kb-press": { trap: 2, abs: 1 },
  "mach-shoulder": { trap: 1 },
  "bw-pike": { trap: 2, calf: 1, hamstring: 1 },
  "bb-bench": { lat: 1 },
  "bb-close-grip": { delt: 2 },
  "bw-dip": { pec: 3, delt: 2 },
  "bw-pushup": { pec: 2, abs: 2 },
  "db-split": { hamstring: 2, calf: 2, groin: 3, glute: 3 },
  "db-lunge": { hamstring: 2, calf: 2, groin: 3, glute: 3 },
  "bw-lunge": { hamstring: 2, calf: 2, groin: 3, glute: 3 },
  "bw-squat": { quad: 2, glute: 1 },
  "band-squat": { quad: 2, glute: 1 },
  "mach-legpress": { hamstring: 1 },
  "bw-bridge": { glute: 2, hamstring: 1, groin: 0 },
  "bw-nordic": { hamstring: 3, calf: 1, groin: 0 },
  "kb-swing": { hamstring: 3, groin: 2 },
  "mach-hip-abd": { groin: 1 },
  "bw-pullup": { abs: 1 },
  "bw-chin": { lat: 3 },
  "bw-legraise": { quad: 2, groin: 2 },
  "bw-row": { abs: 1 },
  "cable-pullover": { tricep: 1, abs: 1 },
  "db-lateral": { trap: 2 },
  "cable-lateral": { trap: 1 },
  "db-hammer": { trap: 0 },
  "db-shrug": { bicep: 0 },
};

const GROIN_BY_PATTERN: Partial<Record<Pattern, number>> = { squat: 2, lunge: 3, hinge: 1 };

/** The training muscle an injury sits in, when it's a muscle and has one. */
export function trainingMuscle(site: Site): Muscle | undefined {
  return isMuscleSite(site) ? TRAINING_MUSCLE[site] : undefined;
}

export function muscleLoad(exercise: Exercise, site: MuscleSite): number {
  const specific = MUSCLE_BY_ID[exercise.id]?.[site];
  if (specific != null) return specific;
  const muscle = TRAINING_MUSCLE[site];
  if (!muscle) return GROIN_BY_PATTERN[exercise.pattern] ?? 0;
  if (exercise.primary.includes(muscle)) return 3;
  if (exercise.secondary.includes(muscle)) return 2;
  return 0;
}

/** How hard an exercise loads an injured joint or muscle, 0 to 3. Rehab moves carry their own numbers. */
export function siteLoad(exercise: Exercise, site: Site): number {
  if (exercise.rehab) return exercise.rehab.loads[site] ?? 0;
  return isMuscleSite(site) ? muscleLoad(exercise, site) : jointLoad(exercise, site);
}

/** With no flagged movement, a test needs something gentler than the hardest lifts: single-joint work, or a move that only half loads the spot. */
const TOO_SHARP_TO_TEST = new Set(["bw-nordic", "db-fly", "cable-fly", "bw-legraise"]);

function canTest(exercise: Exercise, site: Site): boolean {
  if (TOO_SHARP_TO_TEST.has(exercise.id)) return false;
  const load = siteLoad(exercise, site);
  return load === 2 || (load === 3 && isMuscleSite(site) && !exercise.compound);
}

export function hottestRegion(exercise: Exercise): Region | undefined {
  let best: Region | undefined;
  let load = 0;
  for (const region of REGIONS) {
    const value = jointLoad(exercise, region);
    if (value > load) {
      load = value;
      best = region;
    }
  }
  return load > 0 ? best : undefined;
}

export function activeInjuries(injuries: Injury[]): Injury[] {
  return injuries.filter((injury) => injury.phase !== "clear");
}

export function restrictionFor(exercise: Exercise, injuries: Injury[]): Restriction {
  const rank: Record<Restriction, number> = { ok: 0, light: 1, test: 2, avoid: 3 };
  let result: Restriction = "ok";
  const bump = (next: Restriction) => {
    if (rank[next] > rank[result]) result = next;
  };
  for (const injury of injuries) {
    if (injury.phase === "clear") continue;
    const load = siteLoad(exercise, injury.region);
    const suspect = injury.suspectExerciseId === exercise.id;
    if (injury.phase === "out") {
      if (suspect || load >= 2) bump("avoid");
    } else if (injury.phase === "careful") {
      if (suspect || load >= 3) bump("avoid");
      else if (load === 2) bump("light");
    } else if (suspect || (!injury.suspectExerciseId && canTest(exercise, injury.region))) {
      bump("test");
    } else if (load >= 2) {
      bump("avoid");
    }
  }
  return result;
}

export function suggestedPhase(pain: number, onset: Onset, suspectLoad: number): Exclude<Phase, "clear"> {
  if (pain >= 6) return "out";
  if (onset === "next-day" && suspectLoad >= 3) return "out";
  if ((onset === "during" || onset === "outside") && pain >= 4) return "out";
  return "careful";
}

export function phaseHint(phase: Phase, region: Site): string {
  if (phase === "clear") return "Back in the normal rotation.";
  if (isMuscleSite(region)) {
    const name = SITE_LABEL[region].toLowerCase();
    if (phase === "out") return `Nothing that works or stretches the ${name} under load. The rest of training stays.`;
    if (phase === "careful") return `Direct ${name} work stays out and lifts that lean on it go lighter. Rehab does the loading.`;
    return `One light pass at one movement that works the ${name}. If the next day is worse, put it back out.`;
  }
  if (phase === "test") return "One light pass at the flagged movement. If the next day is worse, put it back out.";
  if (phase === "careful") return "The flagged movement and the sharpest variations stay out. Nearby work is lighter.";
  if (region === "knee") return "No squats, lunges, or knee extensions. Hinges and the rest of training stay.";
  if (region === "low-back") return "Heavy hinges stay out. Supported and machine work can stay.";
  if (region === "shoulder") return "Overhead presses, dips, and hard raises stay out.";
  return "Movements that load this hard stay off the plan.";
}

export function delayedNote(exercise: Exercise, region: Site): string | null {
  if (isMuscleSite(region)) return null;
  if (jointLoad(exercise, region) < 3) return null;
  if (region === "knee" && exercise.pattern === "lunge") return "Often fine during the set. Knees complain the next day.";
  return "Often fine during the set. This one shows up later.";
}

export function injuryTitle(injury: Injury): string {
  if (injury.side === "both") return SITE_LABEL[injury.region];
  return `${SIDE_LABEL[injury.side]} ${SITE_LABEL[injury.region].toLowerCase()}`;
}

function place(injury: Injury): string {
  if (injury.side === "both") return SITE_LABEL[injury.region].toLowerCase();
  return `${SIDE_LABEL[injury.side].toLowerCase()} ${SITE_LABEL[injury.region].toLowerCase()}`;
}

function cap(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

const PHASE_RANK: Record<Phase, number> = { out: 0, careful: 1, test: 2, clear: 3 };

export function injuryClause(injuries: Injury[], pickedIds: string[]): string | null {
  const active = activeInjuries(injuries).sort((a, b) => PHASE_RANK[a.phase] - PHASE_RANK[b.phase]);
  const lead = active[0];
  if (!lead) return null;
  const where = place(lead);
  const name = lead.suspectExerciseId ? getExercise(lead.suspectExerciseId)?.name : undefined;
  const scheduled = Boolean(lead.suspectExerciseId && pickedIds.includes(lead.suspectExerciseId));
  let sentence: string;
  if (lead.phase === "test" && scheduled && name) sentence = `Light test for the ${where}: ${name}, then stop.`;
  else if (lead.phase === "test" && !name) sentence = `${cap(where)} gets one light test. Go easy and stop if it hurts.`;
  else if (lead.phase === "test" && name) sentence = `${cap(where)} is still careful. ${name} waits for a day that fits.`;
  else if (lead.phase === "out") {
    sentence = name ? `${cap(where)} stays out after ${name}.` : `${cap(where)} stays out. Hard loading for it is off the plan.`;
  } else {
    sentence = name ? `${cap(where)} is careful. ${name} stays out.` : `${cap(where)} is careful. The sharpest movements stay out.`;
  }
  const extra = active[1];
  if (extra) sentence += ` ${cap(place(extra))} is ${extra.phase === "out" ? "out" : extra.phase === "test" ? "on a test" : "careful"} too.`;
  return sentence;
}

export function avoidReason(exercise: Exercise, injuries: Injury[]): string | null {
  const hit = activeInjuries(injuries).find((injury) => restrictionFor(exercise, [injury]) === "avoid");
  if (!hit) return null;
  if (hit.suspectExerciseId === exercise.id) return `Out while your ${place(hit)} recovers from this.`;
  return `Out while your ${place(hit)} is protected.`;
}

export function lightReason(exercise: Exercise, injuries: Injury[]): string | null {
  if (restrictionFor(exercise, injuries) !== "light") return null;
  const hit = activeInjuries(injuries).find((injury) => siteLoad(exercise, injury.region) >= 2);
  if (!hit) return "Lighter than usual while an injury settles.";
  return `Lighter while your ${place(hit)} settles.`;
}

export function likelyCulprit(workout: Workout): { exercise: Exercise; region: Region } | null {
  let best: { exercise: Exercise; region: Region; load: number; index: number } | null = null;
  for (let index = 0; index < workout.entries.length; index++) {
    const entry = workout.entries[index];
    if (!entry) continue;
    const exercise = getExercise(entry.exerciseId);
    if (!exercise) continue;
    if (!entry.sets.some((set) => set.completed && !set.warmup)) continue;
    for (const region of REGIONS) {
      const load = jointLoad(exercise, region);
      if (load < 3) continue;
      if (!best || load > best.load || (load === best.load && index > best.index)) {
        best = { exercise, region, load, index };
      }
    }
  }
  if (!best) return null;
  return { exercise: best.exercise, region: best.region };
}

export function checkInTarget(history: Workout[], injuries: Injury[], dismissed: string[], now: Date): Workout | null {
  for (let index = history.length - 1; index >= 0; index--) {
    const workout = history[index];
    if (!workout?.finishedAt) continue;
    if (dismissed.includes(workout.id)) return null;
    if (injuries.some((injury) => injury.suspectWorkoutId === workout.id && injury.phase !== "clear")) return null;
    const hours = (now.getTime() - new Date(workout.finishedAt).getTime()) / 36e5;
    if (hours >= 8 && hours <= 40) return workout;
    return null;
  }
  return null;
}

export function noticedAtFor(onset: Onset, workout: Workout | undefined, now: Date): string {
  if (!workout?.finishedAt || onset === "crept" || onset === "during") return now.toISOString();
  const finished = new Date(workout.finishedAt).getTime();
  const stamp = onset === "next-day" ? finished + 20 * 36e5 : finished + 4 * 36e5;
  return new Date(Math.min(now.getTime(), stamp)).toISOString();
}

export function isInjury(value: unknown): value is Injury {
  if (!value || typeof value !== "object") return false;
  const injury = value as Injury;
  return (
    typeof injury.id === "string" &&
    SITES.includes(injury.region) &&
    SIDES.includes(injury.side) &&
    ONSETS.includes(injury.onset) &&
    PHASES.includes(injury.phase) &&
    typeof injury.pain === "number" &&
    typeof injury.noticedAt === "string"
  );
}
