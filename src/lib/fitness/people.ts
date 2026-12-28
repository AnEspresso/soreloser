import { STORE_KEY } from "../../app.ts";
import { browserStorage } from "../device.ts";
import { isCardio, type CardioLog } from "./cardio.ts";
import { isInjury, type Injury } from "./injuries.ts";
import { defaultWorkSchedule, sanitizeSchedule, type Hold, type WorkSchedule } from "./schedule.ts";
import type { BodyLog, Exercise, Profile, Workout } from "./types.ts";

/** Everything that belongs to one person. Nothing here is shared between people on the same phone. */
export interface PersonData {
  profile: Profile | null;
  history: Workout[];
  active: Workout | null;
  bodyLog: BodyLog[];
  customExercises: Exercise[];
  injuries: Injury[];
  /** Classes and rides. Kept apart from history, which is lifting only. */
  cardio: CardioLog[];
  dismissedChecks: string[];
  /** Hard rides this person chose to lift through. */
  ignoredRides: string[];
  schedule: WorkSchedule;
  holds: Hold[];
  summaryId: string | null;
  nonce: number;
}

export interface Person {
  id: string;
  name: string;
}

export const MAX_PEOPLE = 4;

export function emptyPerson(): PersonData {
  return {
    profile: null,
    history: [],
    active: null,
    bodyLog: [],
    customExercises: [],
    injuries: [],
    cardio: [],
    dismissedChecks: [],
    ignoredRides: [],
    schedule: defaultWorkSchedule(),
    holds: [],
    summaryId: null,
    nonce: 1,
  };
}

export function pickPerson(state: PersonData): PersonData {
  const { profile, history, active, bodyLog, customExercises, injuries, cardio, dismissedChecks, ignoredRides, schedule, holds, summaryId, nonce } = state;
  return { profile, history, active, bodyLog, customExercises, injuries, cardio, dismissedChecks, ignoredRides, schedule, holds, summaryId, nonce };
}

function isWorkout(value: unknown): value is Workout {
  if (!value || typeof value !== "object") return false;
  const workout = value as Workout;
  return typeof workout.id === "string" && typeof workout.title === "string" && Array.isArray(workout.entries);
}

function isProfile(value: unknown): value is Profile {
  if (!value || typeof value !== "object") return false;
  const profile = value as Profile;
  return (
    (profile.units === "lb" || profile.units === "kg") &&
    Array.isArray(profile.trainingDays) &&
    Array.isArray(profile.equipment) &&
    typeof profile.goal === "string"
  );
}

function isHold(value: unknown): value is Hold {
  if (!value || typeof value !== "object") return false;
  const hold = value as Hold;
  return typeof hold.id === "string" && typeof hold.title === "string" && typeof hold.start === "string" && typeof hold.end === "string";
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string") : [];
}

/** Checks one person's saved log, from this app or from before it was renamed. Null when it isn't one. */
export function readPerson(raw: unknown): PersonData | null {
  if (!raw || typeof raw !== "object") return null;
  const data = raw as Partial<PersonData>;
  if (data.profile != null && !isProfile(data.profile)) return null;
  if (!Array.isArray(data.history) || !data.history.every(isWorkout)) return null;
  if (data.active != null && !isWorkout(data.active)) return null;
  if (!Array.isArray(data.bodyLog)) return null;
  return {
    profile: data.profile ? { ...data.profile, name: typeof data.profile.name === "string" ? data.profile.name : "" } : null,
    history: data.history,
    active: data.active ?? null,
    bodyLog: data.bodyLog.filter((item) => item && typeof item.weightLb === "number" && typeof item.at === "string"),
    customExercises: Array.isArray(data.customExercises) ? data.customExercises : [],
    injuries: Array.isArray(data.injuries) ? data.injuries.filter(isInjury) : [],
    cardio: Array.isArray(data.cardio) ? data.cardio.filter(isCardio) : [],
    dismissedChecks: strings(data.dismissedChecks),
    ignoredRides: strings(data.ignoredRides),
    schedule: sanitizeSchedule(data.schedule, defaultWorkSchedule()),
    holds: Array.isArray(data.holds) ? data.holds.filter(isHold) : [],
    summaryId: null,
    nonce: typeof data.nonce === "number" ? data.nonce : 1,
  };
}

/*
 * The person using the app is in the main record. Everyone else is parked in a record of their own, so
 * logging a set never rewrites someone else's history.
 */
const parkedKey = (id: string) => `${STORE_KEY}:person:${id}`;

export function readParked(id: string): PersonData | null {
  try {
    const text = browserStorage()?.getItem(parkedKey(id));
    return text ? readPerson(JSON.parse(text)) : null;
  } catch {
    return null;
  }
}

/** False when the browser wouldn't save it, so nothing that depends on it should go ahead. */
export function writeParked(id: string, data: PersonData): boolean {
  const store = browserStorage();
  if (!store) return false;
  try {
    store.setItem(parkedKey(id), JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export function dropParked(id: string): void {
  browserStorage()?.removeItem(parkedKey(id));
}
