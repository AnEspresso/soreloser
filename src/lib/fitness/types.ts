export const MUSCLE_ORDER = [
  "chest",
  "back",
  "shoulders",
  "biceps",
  "triceps",
  "traps",
  "quads",
  "hamstrings",
  "glutes",
  "calves",
  "core",
] as const;

export type Muscle = (typeof MUSCLE_ORDER)[number];

export type Pattern =
  | "squat"
  | "hinge"
  | "lunge"
  | "hpush"
  | "vpush"
  | "hpull"
  | "vpull"
  | "iso"
  | "core";

export type Kit =
  | "barbell"
  | "dumbbell"
  | "cable"
  | "machine"
  | "kettlebell"
  | "band"
  | "bodyweight";

export type Gear = "rack" | "bench" | "pullup";

export type Level = "beginner" | "intermediate" | "advanced";
export type Goal = "strength" | "hypertrophy" | "fitness" | "athletic";
export type Split = "auto" | "ppl" | "upper-lower" | "full" | "body-part";
export type Units = "lb" | "kg";

export type Focus =
  | "push"
  | "pull"
  | "legs"
  | "upper"
  | "lower"
  | "full"
  | "chest"
  | "back"
  | "shoulders"
  | "arms";

export type LoadStyle = "total" | "each" | "added";
export type Metric = "reps" | "sec";

export interface Exercise {
  id: string;
  name: string;
  pattern: Pattern;
  primary: Muscle[];
  secondary: Muscle[];
  kit: Kit;
  gear: Gear[];
  level: Level;
  compound: boolean;
  metric: Metric;
  load: LoadStyle;
  /** Done one side at a time, so the reps or seconds are for each side. */
  perSide?: boolean;
  /** How to set up, how to move, and what to watch for. Moves people add themselves have none. */
  cues: string[];
  baseLb: number;
  stepLb: number;
  bw?: number;
  aliases?: string[];
  custom?: boolean;
  /** Set only on rehab moves, which stay out of the library, the lifting plan, volume, records and recovery. */
  rehab?: RehabInfo;
}

export interface RehabInfo {
  sets: number;
  reps: number;
  /** What a set looks like, in words, such as "Hold 5 seconds each". */
  tempo?: string;
  restSec: number;
  source: { title: string; org: string; url: string };
  /** True where the source names the move but not the reps, so the sets and reps are this app's. */
  ownDose: boolean;
  /** True where the source only asks for the sore side, so doing the other one too is this app's. */
  ownSide: boolean;
  /** How much this move loads a joint or muscle, 0 to 3, keyed by injury site, so it can sit out for a second injury. */
  loads: Record<string, number>;
}

export interface SetPlan {
  id: string;
  weightLb: number;
  reps: number;
  warmup: boolean;
  completed: boolean;
  restSec: number;
  rpe?: number;
}

export interface WorkoutEntry {
  exerciseId: string;
  targetReps: number;
  sets: SetPlan[];
  /** On a rehab move: the injury it is for, in words, such as "Left hamstring". */
  rehabFor?: string;
  /** Made lighter on purpose after a hard ride. The next plan works from the last full-weight session instead. */
  eased?: boolean;
}

export interface PersonalRecord {
  exerciseId: string;
  e1rmLb: number;
  prevLb: number;
}

export interface Workout {
  id: string;
  status: "planned" | "active" | "done";
  focus: Focus;
  title: string;
  reason: string;
  deload: boolean;
  createdAt: string;
  startedAt?: string;
  finishedAt?: string;
  durationSec?: number;
  entries: WorkoutEntry[];
  prs: PersonalRecord[];
  /** Which way of setting first weights this plan used. */
  loads?: number;
  /** Set when a hard ride changed this plan. */
  ride?: RideEffect;
}

export interface RideEffect {
  logId: string;
  /** When the ride stops mattering, a day after it ended. */
  until: string;
  /** Leg day waits its turn, or the leg lifts stay and go lighter. */
  effect: "moved" | "lighter";
  /** The focus that was put off, so the next session picks it up. */
  from?: Focus;
}

export type Sex = "female" | "male" | "unsaid";

export interface Profile {
  name: string;
  goal: Goal;
  level: Level;
  daysPerWeek: number;
  minutes: number;
  split: Split;
  equipment: Kit[];
  gear: Gear[];
  units: Units;
  trainingDays: number[];
  /** These three only set first weights. Missing means not asked yet, and "unsaid" means asked. */
  sex?: Sex;
  heightIn?: number;
  bodyWeightLb?: number;
  /** Weekly cardio minutes, with hard ones counted twice. Missing means 150. */
  cardioGoal?: number;
  onboardedAt: string;
}

export interface BodyLog {
  at: string;
  weightLb: number;
}

export const MUSCLE_LABEL: Record<Muscle, string> = {
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  biceps: "Biceps",
  triceps: "Triceps",
  traps: "Traps",
  quads: "Quads",
  hamstrings: "Hamstrings",
  glutes: "Glutes",
  calves: "Calves",
  core: "Core",
};

export const KIT_LABEL: Record<Kit, string> = {
  barbell: "Barbell",
  dumbbell: "Dumbbell",
  cable: "Cable",
  machine: "Machine",
  kettlebell: "Kettlebell",
  band: "Band",
  bodyweight: "Bodyweight",
};

export const GEAR_LABEL: Record<Gear, string> = {
  rack: "Rack",
  bench: "Bench",
  pullup: "Pull-up bar",
};

export const GOAL_LABEL: Record<Goal, string> = {
  strength: "Strength",
  hypertrophy: "Hypertrophy",
  fitness: "Fitness",
  athletic: "Athletic",
};

export const LEVEL_LABEL: Record<Level, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
};

export const SPLIT_LABEL: Record<Split, string> = {
  auto: "Smart",
  ppl: "Push / pull / legs",
  "upper-lower": "Upper / lower",
  full: "Full body",
  "body-part": "Body part",
};

export const FOCUS_LABEL: Record<Focus, string> = {
  push: "Push",
  pull: "Pull",
  legs: "Legs",
  upper: "Upper",
  lower: "Lower",
  full: "Full body",
  chest: "Chest",
  back: "Back",
  shoulders: "Shoulders",
  arms: "Arms",
};

export const FOCUS_MUSCLES: Record<Focus, Muscle[]> = {
  push: ["chest", "shoulders", "triceps"],
  pull: ["back", "biceps", "traps"],
  legs: ["quads", "hamstrings", "glutes", "calves"],
  upper: ["chest", "back", "shoulders", "biceps", "triceps", "traps"],
  lower: ["quads", "hamstrings", "glutes", "calves", "core"],
  full: ["chest", "back", "quads", "hamstrings", "shoulders", "core"],
  chest: ["chest", "triceps", "shoulders"],
  back: ["back", "biceps", "traps"],
  shoulders: ["shoulders", "triceps", "traps"],
  arms: ["biceps", "triceps", "shoulders"],
};

export const WEEK_DISPLAY: { day: number; short: string; name: string }[] = [
  { day: 1, short: "M", name: "Monday" },
  { day: 2, short: "T", name: "Tuesday" },
  { day: 3, short: "W", name: "Wednesday" },
  { day: 4, short: "T", name: "Thursday" },
  { day: 5, short: "F", name: "Friday" },
  { day: 6, short: "S", name: "Saturday" },
  { day: 0, short: "S", name: "Sunday" },
];

export const KG_PER_LB = 0.45359237;
