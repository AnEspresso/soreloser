import "../testing/storage.ts";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATALOG, getExercise } from "./catalog.ts";
import { buildWorkout, makeEntry, preset, suggest } from "./engine.ts";
import { starterWeight, suitsPerson } from "./loads.ts";
import { sampleProfile } from "./sample.ts";
import { useFitness } from "./store.ts";
import type { Profile, Workout } from "./types.ts";

const now = new Date(2026, 11, 30, 12);
const man: Profile = { ...sampleProfile(now), ...preset("gym"), bodyWeightLb: 180 };
const woman: Profile = { ...man, sex: "female", heightIn: 64, bodyWeightLb: 130 };
const unasked: Profile = { ...man, sex: undefined, heightIn: undefined, bodyWeightLb: undefined };
const lift = (id: string) => getExercise(id)!;
const first = (id: string, profile: Profile, history: Workout[] = []) => starterWeight(lift(id), profile, history);

function did(id: string, weightLb: number, reps = 8, targetReps = 8, rpe?: number): Workout {
  return {
    id, status: "done", focus: "push", title: "", reason: "", deload: false, createdAt: now.toISOString(), finishedAt: now.toISOString(), prs: [],
    entries: [{ exerciseId: id, targetReps, sets: [1, 2, 3].map((n) => ({ id: String(n), weightLb, reps, rpe, warmup: false, completed: true, restSec: 90 })) }],
  };
}

describe("first weights", () => {
  it("fit the person instead of being one number for everyone", () => {
    assert.ok(first("db-incline", woman) <= 20, String(first("db-incline", woman)));
    assert.ok(first("db-incline", man) > first("db-incline", woman));
    for (const exercise of CATALOG) {
      assert.ok(starterWeight(exercise, woman, []) <= starterWeight(exercise, man, []), exercise.id);
      assert.ok(starterWeight(exercise, man, []) <= Math.max(45, exercise.baseLb), exercise.id);
    }
  });

  it("stay light when the questions were skipped or never asked", () => {
    for (const exercise of CATALOG) assert.ok(starterWeight(exercise, unasked, []) <= starterWeight(exercise, man, []), exercise.id);
    assert.equal(first("db-incline", { ...unasked, sex: "unsaid" }), first("db-incline", unasked));
    assert.equal(first("bb-squat", { ...man, bodyWeightLb: 9000 }), first("bb-squat", { ...man, bodyWeightLb: undefined }));
  });

  it("stop going up with body weight past what the height supports", () => {
    assert.equal(first("bb-squat", { ...woman, bodyWeightLb: 200 }), first("bb-squat", { ...woman, bodyWeightLb: 260 }));
  });

  it("never ask for less than an empty bar, and plan something lighter when the bar is too heavy", () => {
    assert.equal(first("bb-ohp", woman), 45);
    assert.equal(suitsPerson(lift("bb-ohp"), woman, []), false);
    assert.equal(suitsPerson(lift("bb-ohp"), woman, [did("bb-ohp", 45)]), true);
    for (let nonce = 0; nonce < 30; nonce++) {
      const plan = buildWorkout({ ...woman, split: "ppl", level: "beginner" }, [], now, nonce);
      for (const entry of plan.entries) assert.ok(suitsPerson(lift(entry.exerciseId), { ...woman, level: "beginner" }, []), entry.exerciseId);
    }
  });

  it("learn from the lifts already logged, one half of the body at a time", () => {
    const usual = first("db-press", man);
    assert.ok(first("db-press", man, [did("db-incline", 15, 6)]) < usual);
    assert.equal(first("db-goblet", man, [did("db-incline", 15, 6)]), first("db-goblet", man));
    assert.ok(first("db-press", woman, [did("db-incline", 40), did("db-row", 45), did("mach-chest", 70)]) > first("db-press", woman));
    // Doing the light first weight as planned is not a sign of being weaker.
    assert.equal(first("db-press", man, [did("db-incline", first("db-incline", man))]), usual);
  });
});

describe("going up", () => {
  it("adds reps before a jump that is big for the weight", () => {
    const next = (weight: number, reps: number, target: number) => suggest(lift("db-incline"), woman, [did("db-incline", weight, reps, target)], false);
    assert.deepEqual(next(15, 8, 8), { weightLb: 15, reps: 10 });
    assert.deepEqual(next(15, 10, 10), { weightLb: 15, reps: 12 });
    assert.deepEqual(next(15, 12, 12), { weightLb: 20, reps: 8 });
    assert.deepEqual(next(60, 8, 8), { weightLb: 65, reps: 8 });
  });
});

describe("answering later", () => {
  const store = () => useFitness.getState();

  it("fixes first-time lifts in a session under way and leaves ticked sets alone", () => {
    store().completeOnboarding({ ...man, sex: undefined, split: "ppl" });
    const [one, two] = store().active!.entries;
    const heavy = (id: string) => makeEntry(lift(id), man, [], false);
    useFitness.setState({ active: { ...store().active!, entries: [heavy("db-incline"), heavy("db-press")] } });
    assert.ok(one && two);
    const set = store().active!.entries[0]!.sets.at(-1)!;
    store().toggleSet("db-incline", set.id);
    const before = store().active!.entries[1]!.sets.at(-1)!.weightLb;
    store().saveBody({ sex: "female", heightIn: 64, bodyWeightLb: 130 });
    assert.equal(store().active!.entries[0]!.sets.at(-1)!.weightLb, set.weightLb);
    assert.ok(store().active!.entries[1]!.sets.at(-1)!.weightLb < before);
    assert.equal(store().bodyLog.at(-1)!.weightLb, 130);
  });

  it("carries a changed weight to the sets still to come", () => {
    store().completeOnboarding(man);
    useFitness.setState({ active: { ...store().active!, entries: [makeEntry(lift("db-incline"), man, [], false)] } });
    const sets = () => store().active!.entries[0]!.sets;
    store().toggleSet("db-incline", sets()[0]!.id);
    const was = sets()[0]!.weightLb;
    store().updateSet("db-incline", sets()[1]!.id, { weightLb: 20 });
    assert.deepEqual(sets().map((set) => set.weightLb), [was, 20, 20, 20]);
  });
});
