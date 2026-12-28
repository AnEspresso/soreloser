import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { OLD_STORE_KEY, STORE_KEY } from "../../app.ts";
import type { BackupPerson } from "../backup/file.ts";
import { browserStorage, useDevice } from "../device.ts";
import { getExercise, setCustomExercises } from "./catalog.ts";
import { isCardio, type CardioLog } from "./cardio.ts";
import { buildWorkout, detectPrs, lastEntry, makeEntry, roundWeight } from "./engine.ts";
import { noticedAtFor, restrictionFor, type Injury, type InjurySeed } from "./injuries.ts";
import { dropParked, emptyPerson, MAX_PEOPLE, pickPerson, readParked, writeParked, type Person, type PersonData } from "./people.ts";
import { LOADS } from "./loads.ts";
import { buildRehab } from "./rehab.ts";
import { isLegLift } from "./rides.ts";
import { buildSample, sampleProfile } from "./sample.ts";
import { sanitizeSchedule, type Hold, type WorkSchedule } from "./schedule.ts";
import type { Exercise, Profile, SetPlan, Units, Workout } from "./types.ts";

/** Where each person in a backup goes: an id already on this phone, or "new". */
export interface ImportChoice {
  person: BackupPerson;
  into: string;
}

/** The person using the app, spread out, plus who else is on this phone. */
interface FitnessState extends PersonData {
  personId: string;
  people: Person[];
  injuryComposer: null | { editId?: string; seed?: InjurySeed };
  cardioComposer: null | { editId?: string };
  restUntil: number | null;
  muted: boolean;
  /** False when the browser wouldn't save, in which case nothing changed. */
  switchPerson: (id: string) => boolean;
  addPerson: () => boolean;
  /** Erases one person's log from this phone and leaves everyone else's alone. */
  removePerson: (id: string) => void;
  importPeople: (choices: ImportChoice[]) => boolean;
  liftThroughRide: () => void;
  completeOnboarding: (profile: Profile) => void;
  updateProfile: (patch: Partial<Profile>) => void;
  planSession: (bump?: boolean) => void;
  startSession: () => void;
  updateSet: (exerciseId: string, setId: string, patch: Partial<Pick<SetPlan, "weightLb" | "reps" | "rpe">>) => void;
  toggleSet: (exerciseId: string, setId: string) => void;
  addSet: (exerciseId: string) => void;
  removeExercise: (exerciseId: string) => void;
  swapExercise: (exerciseId: string, nextId: string) => void;
  addExercise: (exerciseId: string) => void;
  finishSession: () => void;
  discardSession: () => void;
  clearSummary: () => void;
  repeatWorkout: (id: string) => void;
  logBody: (weightLb: number) => void;
  saveBody: (body: BodyDetails) => void;
  addCustom: (exercise: Exercise) => void;
  removeCustom: (id: string) => boolean;
  loadSample: () => void;
  setRest: (seconds: number | null) => void;
  addRest: (seconds: number) => void;
  setMuted: (muted: boolean) => void;
  setUnits: (units: Units) => void;
  openInjuryLog: (seed?: InjurySeed) => void;
  openInjuryEdit: (id: string) => void;
  closeInjuryComposer: () => void;
  logInjury: (draft: Omit<Injury, "id" | "createdAt" | "checks" | "noticedAt"> & { noticedAt?: string }) => void;
  updateInjury: (id: string, patch: Partial<Pick<Injury, "phase" | "pain" | "note" | "side" | "rehab">>) => void;
  clearInjury: (id: string) => void;
  openCardio: (editId?: string) => void;
  closeCardio: () => void;
  /** Saves to `who`, moving an existing workout to them if it was logged under someone else. */
  saveCardio: (draft: Omit<CardioLog, "id" | "createdAt">, id?: string, who?: string) => boolean;
  removeCardio: (id: string) => void;
  dismissCheck: (workoutId: string) => void;
  updateSchedule: (patch: Partial<WorkSchedule>) => void;
  addHold: (hold: Omit<Hold, "id">) => void;
  removeHold: (id: string) => void;
}

/** A fresh plan from everything that shapes one: lifting, Peloton and injuries. */
function plan(
  state: Pick<PersonData, "history" | "injuries" | "cardio" | "nonce" | "ignoredRides">,
  profile: Profile,
  nonce = state.nonce,
): Workout {
  return buildWorkout(profile, state.history, new Date(), nonce, state.injuries, state.cardio, state.ignoredRides);
}

function byStart(logs: CardioLog[]): CardioLog[] {
  return [...logs].sort((a, b) => a.at.localeCompare(b.at));
}

function rename(people: Person[], id: string, name: string): Person[] {
  const next = { id, name: name.trim() };
  return people.some((person) => person.id === id) ? people.map((person) => (person.id === id ? next : person)) : [...people, next];
}

export type BodyDetails = Pick<Profile, "sex" | "heightIn" | "bodyWeightLb">;

/** A new weight carries on to the sets still to come, so a weight that was wrong is only fixed once. */
function patchSet(sets: SetPlan[], id: string, patch: Partial<SetPlan>): SetPlan[] {
  const at = sets.findIndex((set) => set.id === id);
  const old = sets[at];
  if (!old) return sets;
  return sets.map((set, index) => {
    if (index === at) return { ...set, ...patch };
    const follows = patch.weightLb !== undefined && index > at && !old.warmup && !set.warmup && !set.completed && set.weightLb === old.weightLb;
    return follows ? { ...set, weightLb: patch.weightLb! } : set;
  });
}

/** Closes whatever was open on screen, so it can't carry over to another person. */
const closed = { injuryComposer: null, cardioComposer: null, restUntil: null };

/** Keeps a browser that is out of space from breaking the app, and says so on screen. */
const logStorage = {
  getItem: (key: string) => {
    const store = browserStorage();
    return store?.getItem(key) ?? store?.getItem(OLD_STORE_KEY) ?? null;
  },
  setItem: (key: string, value: string) => {
    let failed = false;
    try {
      browserStorage()?.setItem(key, value);
    } catch {
      failed = true;
    }
    if (useDevice.getState().saveFailed !== failed) useDevice.setState({ saveFailed: failed });
  },
  removeItem: (key: string) => browserStorage()?.removeItem(key),
};

export const useFitness = create<FitnessState>()(
  persist(
    (set, get) => ({
      ...emptyPerson(),
      ...closed,
      personId: crypto.randomUUID(),
      people: [],
      muted: false,
      switchPerson: (id) => {
        const { personId } = get();
        if (id === personId) return true;
        const next = readParked(id);
        if (!next) return false;
        // Park first. If that can't be saved, stay put rather than risk the log on screen.
        if (get().profile && !writeParked(personId, pickPerson(get()))) return false;
        set({ ...next, ...closed, personId: id });
        if (useDevice.getState().saveFailed) return false;
        dropParked(id);
        return true;
      },
      addPerson: () => {
        const { personId, people, profile } = get();
        if (!profile || people.length >= MAX_PEOPLE || !writeParked(personId, pickPerson(get()))) return false;
        const id = crypto.randomUUID();
        set({ ...emptyPerson(), ...closed, personId: id, people: [...people, { id, name: "" }] });
        return true;
      },
      removePerson: (id) => {
        const people = get().people.filter((person) => person.id !== id);
        if (id !== get().personId) {
          dropParked(id);
          set({ people });
          return;
        }
        for (const person of people) {
          const next = readParked(person.id);
          if (!next) continue;
          set({ ...next, ...closed, personId: person.id, people });
          if (!useDevice.getState().saveFailed) dropParked(person.id);
          return;
        }
        set({ ...emptyPerson(), ...closed, personId: crypto.randomUUID(), people });
      },
      importPeople: (choices) => {
        let people = get().people;
        let current: PersonData | null = null;
        let { personId } = get();
        // A phone with nothing on it yet takes the first person as its own.
        let blank = !get().profile;
        for (const { person, into } of choices) {
          let id = into;
          if (into === "new") {
            const taken = !person.id || people.some((item) => item.id === person.id);
            id = taken ? crypto.randomUUID() : person.id!;
            if (blank) {
              people = people.filter((item) => item.id !== personId);
              personId = id;
            }
          }
          if (id === personId) {
            current = person.data;
            blank = false;
          } else if (!writeParked(id, person.data)) return false;
          people = rename(people, id, person.name);
        }
        set({ ...(current ?? {}), ...closed, personId, people });
        return !useDevice.getState().saveFailed;
      },
      liftThroughRide: () => {
        const { active, profile, ignoredRides } = get();
        if (!active?.ride || active.status !== "planned" || !profile) return;
        set({ ignoredRides: [...ignoredRides, active.ride.logId].slice(-20) });
        set({ active: plan(get(), profile) });
      },
      completeOnboarding: (profile) => {
        const next = { ...profile, name: profile.name.trim(), onboardedAt: new Date().toISOString() };
        const { personId, people } = get();
        const bodyLog = next.bodyWeightLb ? [{ at: next.onboardedAt, weightLb: next.bodyWeightLb }] : [];
        set({ ...emptyPerson(), ...closed, profile: next, bodyLog, active: buildWorkout(next, [], new Date(), 1), people: rename(people, personId, next.name) });
      },
      updateProfile: (patch) => {
        const current = get().profile;
        if (!current) return;
        const profile = { ...current, ...patch };
        set({ profile, ...(patch.name === undefined ? {} : { people: rename(get().people, get().personId, patch.name) }) });
        const active = get().active;
        const rebuildKeys: (keyof Profile)[] = ["goal", "level", "daysPerWeek", "minutes", "split", "equipment", "gear"];
        if (active?.status === "planned" && rebuildKeys.some((key) => patch[key] !== undefined)) {
          set({ active: plan(get(), profile) });
        }
      },
      planSession: (bump = false) => {
        const profile = get().profile;
        if (!profile) return;
        const nonce = bump ? get().nonce + 1 : get().nonce;
        set({
          nonce,
          restUntil: null,
          active: plan(get(), profile, nonce),
        });
      },
      startSession: () => {
        const active = get().active;
        if (!active) return;
        set({
          active: {
            ...active,
            status: "active",
            startedAt: active.startedAt ?? new Date().toISOString(),
          },
        });
      },
      updateSet: (exerciseId, setId, patch) => {
        const active = get().active;
        if (!active) return;
        set({
          active: {
            ...active,
            entries: active.entries.map((entry) =>
              entry.exerciseId === exerciseId ? { ...entry, sets: patchSet(entry.sets, setId, patch) } : entry,
            ),
          },
        });
      },
      toggleSet: (exerciseId, setId) => {
        const active = get().active;
        if (!active) return;
        let rest: number | null = null;
        const entries = active.entries.map((entry) => {
          if (entry.exerciseId !== exerciseId) return entry;
          return {
            ...entry,
            sets: entry.sets.map((item) => {
              if (item.id !== setId) return item;
              const completed = !item.completed;
              if (completed) rest = item.restSec;
              return { ...item, completed };
            }),
          };
        });
        set({
          active: {
            ...active,
            status: "active",
            startedAt: active.startedAt ?? new Date().toISOString(),
            entries,
          },
          restUntil: rest != null ? Date.now() + rest * 1000 : get().restUntil,
        });
      },
      addSet: (exerciseId) => {
        const active = get().active;
        if (!active) return;
        set({
          active: {
            ...active,
            entries: active.entries.map((entry) => {
              if (entry.exerciseId !== exerciseId) return entry;
              const last = entry.sets[entry.sets.length - 1];
              if (!last) return entry;
              return {
                ...entry,
                sets: [
                  ...entry.sets,
                  {
                    ...last,
                    id: crypto.randomUUID(),
                    completed: false,
                    warmup: false,
                    rpe: undefined,
                  },
                ],
              };
            }),
          },
        });
      },
      removeExercise: (exerciseId) => {
        const active = get().active;
        if (!active || active.entries.length <= 1) return;
        set({ active: { ...active, entries: active.entries.filter((entry) => entry.exerciseId !== exerciseId) } });
      },
      swapExercise: (exerciseId, nextId) => {
        const profile = get().profile;
        const active = get().active;
        const exercise = getExercise(nextId);
        if (!profile || !active || !exercise) return;
        if (restrictionFor(exercise, get().injuries) === "avoid") return;
        if (active.entries.some((entry) => entry.exerciseId === nextId)) return;
        set({
          active: {
            ...active,
            entries: active.entries.map((entry) =>
              entry.exerciseId === exerciseId
                ? makeEntry(exercise, profile, get().history, active.deload, restrictionFor(exercise, get().injuries), active.ride?.effect === "lighter" && isLegLift(exercise))
                : entry,
            ),
          },
        });
      },
      addExercise: (exerciseId) => {
        const profile = get().profile;
        const exercise = getExercise(exerciseId);
        if (!profile || !exercise) return;
        if (restrictionFor(exercise, get().injuries) === "avoid") return;
        let active = get().active;
        if (!active) active = plan(get(), profile);
        if (active.entries.some((entry) => entry.exerciseId === exerciseId)) {
          set({ active });
          return;
        }
        set({
          active: {
            ...active,
            entries: [
              ...active.entries,
              makeEntry(exercise, profile, get().history, active.deload, restrictionFor(exercise, get().injuries), active.ride?.effect === "lighter" && isLegLift(exercise)),
            ],
          },
        });
      },
      finishSession: () => {
        const active = get().active;
        const profile = get().profile;
        if (!active || !profile) return;
        const logged = active.entries.some((entry) => entry.sets.some((set) => set.completed && !set.warmup));
        if (!logged) return;
        const now = new Date();
        const started = active.startedAt ? new Date(active.startedAt).getTime() : now.getTime();
        const finished: Workout = {
          ...active,
          status: "done",
          startedAt: active.startedAt ?? now.toISOString(),
          finishedAt: now.toISOString(),
          durationSec: Math.max(60, Math.round((now.getTime() - started) / 1000)),
          prs: detectPrs(get().history, active, profile.bodyWeightLb),
        };
        set({
          history: [...get().history, finished],
          active: null,
          summaryId: finished.id,
          restUntil: null,
        });
        useDevice.getState().noteChange();
      },
      discardSession: () => set({ active: null, restUntil: null }),
      clearSummary: () => set({ summaryId: null }),
      repeatWorkout: (id) => {
        const workout = get().history.find((item) => item.id === id);
        const profile = get().profile;
        if (!workout || !profile) return;
        const injuries = get().injuries;
        const lifts = workout.entries.filter((entry) => !entry.rehabFor);
        const entries = lifts.flatMap((entry) => {
          const exercise = getExercise(entry.exerciseId);
          if (!exercise) return [entry];
          const limit = restrictionFor(exercise, injuries);
          if (limit === "avoid") return [];
          const scale = limit === "test" ? 0.6 : limit === "light" ? 0.85 : 1;
          return [
            {
              ...entry,
              eased: undefined,
              sets: entry.sets.map((set) => ({
                ...set,
                id: crypto.randomUUID(),
                completed: false,
                rpe: undefined,
                weightLb: scale === 1 ? set.weightLb : roundWeight(set.weightLb * scale, exercise.stepLb || 5, profile.units),
              })),
            },
          ];
        });
        set({
          summaryId: null,
          restUntil: null,
          active: entries.length
            ? {
                ...workout,
                id: crypto.randomUUID(),
                status: "planned",
                createdAt: new Date().toISOString(),
                startedAt: undefined,
                finishedAt: undefined,
                durationSec: undefined,
                prs: [],
                ride: undefined,
                loads: LOADS,
                reason: entries.length === lifts.length ? workout.reason : "Repeated without the movements your injury is sitting out.",
                // Old rehab stays in the past. Today's injuries decide what to add now.
                entries: [...buildRehab(injuries, profile.equipment), ...entries],
              }
            : plan(get(), profile),
        });
      },
      logBody: (weightLb) => {
        const profile = get().profile;
        if (!profile || !(weightLb > 0)) return;
        const entry = { at: new Date().toISOString(), weightLb };
        set({
          bodyLog: [...get().bodyLog, entry],
          profile: { ...profile, bodyWeightLb: weightLb },
        });
        useDevice.getState().noteChange();
      },
      saveBody: (body) => {
        const current = get().profile;
        if (!current) return;
        const profile = { ...current, ...body };
        const weighed = body.bodyWeightLb && body.bodyWeightLb !== current.bodyWeightLb;
        set({ profile, ...(weighed ? { bodyLog: [...get().bodyLog, { at: new Date().toISOString(), weightLb: body.bodyWeightLb! }] } : {}) });
        const { active, history, injuries } = get();
        // Which lifts suit someone depends on their sex, so a plan nobody has started is made again.
        if (active?.status === "planned" && profile.sex !== current.sex) set({ active: plan(get(), profile) });
        // Any other session keeps its moves. Only first-time lifts with nothing ticked get the new weight.
        else if (active) {
          const entries = active.entries.map((entry) => {
            const exercise = getExercise(entry.exerciseId);
            if (!exercise || exercise.rehab || lastEntry(history, exercise.id) || entry.sets.some((set) => set.completed)) return entry;
            return makeEntry(exercise, profile, history, active.deload, restrictionFor(exercise, injuries), entry.eased);
          });
          set({ active: { ...active, entries } });
        }
        useDevice.getState().noteChange();
      },
      addCustom: (exercise) => set({ customExercises: [...get().customExercises, exercise] }),
      removeCustom: (id) => {
        const active = get().active;
        if (active?.status === "active" && active.entries.some((entry) => entry.exerciseId === id)) return false;
        set({
          customExercises: get().customExercises.filter((exercise) => exercise.id !== id),
          active:
            active && active.status === "planned"
              ? { ...active, entries: active.entries.filter((entry) => entry.exerciseId !== id) }
              : active,
        });
        return true;
      },
      loadSample: () => {
        const now = new Date();
        const profile = get().profile ?? sampleProfile(now);
        const sample = buildSample(now);
        const latest = sample.bodyLog[sample.bodyLog.length - 1];
        const nextProfile = {
          ...profile,
          bodyWeightLb: profile.bodyWeightLb ?? latest?.weightLb,
        };
        const nonce = get().nonce + 1;
        set({
          ...emptyPerson(),
          ...closed,
          profile: nextProfile,
          customExercises: get().customExercises,
          schedule: get().schedule,
          history: sample.history,
          bodyLog: sample.bodyLog,
          active: buildWorkout(nextProfile, sample.history, now, nonce),
          nonce,
          people: rename(get().people, get().personId, nextProfile.name),
        });
      },
      setRest: (seconds) => set({ restUntil: seconds == null ? null : Date.now() + seconds * 1000 }),
      addRest: (seconds) => {
        const until = get().restUntil;
        const base = until && until > Date.now() ? until : Date.now();
        set({ restUntil: base + seconds * 1000 });
      },
      setMuted: (muted) => set({ muted }),
      setUnits: (units) => {
        const profile = get().profile;
        if (!profile) return;
        set({ profile: { ...profile, units } });
      },
      openInjuryLog: (seed) => set({ injuryComposer: { seed } }),
      openInjuryEdit: (id) => set({ injuryComposer: { editId: id } }),
      closeInjuryComposer: () => set({ injuryComposer: null }),
      logInjury: (draft) => {
        const now = new Date();
        const workout = draft.suspectWorkoutId
          ? get().history.find((item) => item.id === draft.suspectWorkoutId) ??
            (get().active?.id === draft.suspectWorkoutId ? get().active ?? undefined : undefined)
          : undefined;
        const pain = Math.max(0, Math.min(10, Math.round(draft.pain)));
        const injury: Injury = {
          ...draft,
          pain,
          note: draft.note.trim(),
          noticedAt: draft.noticedAt ?? noticedAtFor(draft.onset, workout, now),
          id: crypto.randomUUID(),
          createdAt: now.toISOString(),
          checks: [{ at: now.toISOString(), pain }],
        };
        const injuries = [
          ...get().injuries.filter(
            (item) => !(item.phase !== "clear" && item.region === injury.region && item.side === injury.side),
          ),
          injury,
        ];
        set({ injuries, injuryComposer: null });
        useDevice.getState().noteChange();
        const profile = get().profile;
        const active = get().active;
        if (profile && active?.status === "planned") {
          set({ active: plan(get(), profile) });
        }
      },
      updateInjury: (id, patch) => {
        const now = new Date().toISOString();
        const injuries = get().injuries.map((injury) => {
          if (injury.id !== id) return injury;
          const pain = patch.pain == null ? injury.pain : Math.max(0, Math.min(10, Math.round(patch.pain)));
          return {
            ...injury,
            ...patch,
            pain,
            note: patch.note == null ? injury.note : patch.note.trim(),
            checks: patch.pain != null && pain !== injury.pain ? [...injury.checks, { at: now, pain }] : injury.checks,
          };
        });
        set({ injuries });
        const profile = get().profile;
        const active = get().active;
        if (profile && active?.status === "planned") {
          set({ active: plan(get(), profile) });
        }
      },
      clearInjury: (id) => {
        const injuries = get().injuries.map((injury) => (injury.id === id ? { ...injury, phase: "clear" as const } : injury));
        set({ injuries, injuryComposer: null });
        const profile = get().profile;
        const active = get().active;
        if (profile && active?.status === "planned") {
          set({ active: plan(get(), profile) });
        }
      },
      openCardio: (editId) => set({ cardioComposer: { editId } }),
      closeCardio: () => set({ cardioComposer: null }),
      saveCardio: (draft, id, who = get().personId) => {
        const existing = id ? get().cardio.find((item) => item.id === id) : undefined;
        const log: CardioLog = {
          ...draft,
          title: draft.title?.trim() || undefined,
          id: existing?.id ?? crypto.randomUUID(),
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
        if (!isCardio(log)) return false;
        const rest = get().cardio.filter((item) => item.id !== log.id);
        if (who === get().personId) set({ cardio: byStart([...rest, log]), cardioComposer: null });
        else {
          const theirs = readParked(who);
          // Their next plan is made again when they open the app, with this in it.
          if (!theirs || !writeParked(who, { ...theirs, cardio: byStart([...theirs.cardio, log]), active: theirs.active?.status === "planned" ? null : theirs.active })) return false;
          set({ cardio: rest, cardioComposer: null });
        }
        useDevice.getState().noteChange();
        const profile = get().profile;
        if (profile && get().active?.status === "planned") set({ active: plan(get(), profile) });
        return true;
      },
      removeCardio: (id) => {
        set({ cardio: get().cardio.filter((item) => item.id !== id), cardioComposer: null });
        const profile = get().profile;
        if (profile && get().active?.status === "planned") set({ active: plan(get(), profile) });
      },
      dismissCheck: (workoutId) => {
        if (get().dismissedChecks.includes(workoutId)) return;
        set({ dismissedChecks: [...get().dismissedChecks, workoutId].slice(-40) });
      },
      updateSchedule: (patch) => set({ schedule: sanitizeSchedule(patch, get().schedule) }),
      addHold: (hold) => {
        if (!hold.start || !hold.end || new Date(hold.end) <= new Date(hold.start)) return;
        set({
          holds: [
            ...get().holds,
            { id: crypto.randomUUID(), title: hold.title.trim() || "Conflict", start: hold.start, end: hold.end },
          ].slice(-30),
        });
      },
      removeHold: (id) => set({ holds: get().holds.filter((hold) => hold.id !== id) }),
    }),
    {
      name: STORE_KEY,
      skipHydration: true,
      storage: createJSONStorage(() => logStorage),
      // Logs from before profiles have no person yet. The log on this phone becomes the first one.
      merge: (saved, current) => {
        const state = { ...current, ...(saved as Partial<FitnessState> | undefined) };
        if (state.profile && !state.people.some((person) => person.id === state.personId)) state.people = rename(state.people, state.personId, state.profile.name);
        return state;
      },
      partialize: (state) => ({ ...pickPerson(state), personId: state.personId, people: state.people, muted: state.muted }),
    },
  ),
);

useFitness.subscribe((state) => {
  setCustomExercises(state.customExercises);
});
