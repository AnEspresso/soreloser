import assert from "node:assert/strict";
import { beforeEach, describe, it } from "node:test";
import { addDays, addHours } from "date-fns";
import { CLASS_TYPES, calorieWeeks, cardioFatigue, cardioThisWeek, classShare, creditList, isCardio, type CardioLog } from "./cardio.ts";
import { freshnessMap } from "./engine.ts";
import { sampleProfile } from "./sample.ts";
import { useFitness } from "./store.ts";

const now = new Date(2026, 11, 30, 18); // a Wednesday

function log(patch: Partial<CardioLog> = {}): CardioLog {
  return { id: "c", source: "peloton", type: "cycling", at: addHours(now, -2).toISOString(), minutes: 45, calories: 400, effort: "moderate", createdAt: now.toISOString(), ...patch };
}

describe("Peloton credit", () => {
  it("tires the legs after a ride and leaves the chest alone", () => {
    const fresh = freshnessMap([], now, [log()]);
    assert.ok(fresh.quads < 80 && fresh.hamstrings < 80, JSON.stringify(fresh));
    assert.equal(fresh.chest, 100);
    assert.equal(fresh.biceps, 100);
  });

  it("fades with time, and a longer or harder class costs more", () => {
    const soon = freshnessMap([], now, [log()]).quads;
    assert.ok(freshnessMap([], addDays(now, 2), [log()]).quads > soon);
    assert.ok(freshnessMap([], now, [log({ effort: "hard" })]).quads < soon);
    assert.ok(freshnessMap([], now, [log({ minutes: 20 })]).quads > soon);
  });

  it("uses the Body activity percentages in place of the class type's split", () => {
    const body = { chest: 60, triceps: 20 };
    const fatigue = cardioFatigue(log({ body }));
    assert.deepEqual(Object.keys(fatigue).sort(), ["chest", "triceps"]);
    assert.equal(creditList(log({ body }))[0]!.muscle, "chest");
  });

  it("gives nothing for stretching, meditation, or an unknown class", () => {
    for (const type of ["stretching", "meditation", "other"] as const) assert.deepEqual(creditList(log({ type })), []);
  });

  it("never hands out more than the whole class", () => {
    for (const type of CLASS_TYPES) {
      const total = Object.values(classShare({ type })).reduce((sum, value) => sum + value, 0);
      assert.ok(total <= 100, `${type} adds up to ${total}`);
    }
  });
});

describe("Peloton totals", () => {
  it("adds up this week only, and says when calories are missing", () => {
    const logs = [log(), log({ id: "d", calories: undefined }), log({ id: "e", at: addDays(now, -7).toISOString() })];
    assert.deepEqual(cardioThisWeek(logs, now), { count: 2, minutes: 90, calories: 400, missingCalories: 1 });
    assert.deepEqual(calorieWeeks(logs, 3, now).map((row) => row.volume), [0, 400, 400]);
  });

  it("refuses a broken record", () => {
    assert.equal(isCardio(log()), true);
    for (const bad of [{ minutes: 0 }, { at: "soon" }, { type: "swimming" }, { calories: -5 }, { body: { ears: 10 } }]) {
      assert.equal(isCardio({ ...log(), ...bad }), false, JSON.stringify(bad));
    }
  });
});

describe("saving", () => {
  const store = () => useFitness.getState();
  const draft = { source: "peloton" as const, type: "cycling" as const, at: addHours(new Date(), -1).toISOString(), minutes: 45, calories: 400, effort: "moderate" as const };
  beforeEach(() => {
    store().removePerson(store().personId);
    store().completeOnboarding(sampleProfile(new Date()));
  });

  it("adds, edits and deletes, and keeps the list in date order", () => {
    assert.equal(store().saveCardio(draft), true);
    store().saveCardio({ ...draft, at: addDays(new Date(), -3).toISOString(), calories: 200 });
    assert.deepEqual(store().cardio.map((item) => item.calories), [200, 400]);
    const id = store().cardio[1]!.id;
    store().saveCardio({ ...draft, calories: 410 }, id);
    assert.equal(store().cardio.length, 2);
    assert.equal(store().cardio[1]!.calories, 410);
    store().removeCardio(id);
    assert.equal(store().cardio.length, 1);
    assert.equal(store().saveCardio({ ...draft, minutes: 0 }), false);
  });

  it("replans a workout that hasn't started, and leaves a started one alone", () => {
    const before = store().active!.id;
    store().saveCardio(draft);
    assert.notEqual(store().active!.id, before);
    store().startSession();
    const started = store().active!.id;
    store().saveCardio(draft);
    store().logInjury({ region: "quad", side: "left", onset: "outside", phase: "out", pain: 4, note: "" });
    assert.equal(store().active!.id, started);
  });

  it("repeats an old workout with today's rehab, not the old one", () => {
    store().logInjury({ region: "calf", side: "left", onset: "outside", phase: "careful", pain: 2, note: "" });
    const first = store().active!;
    assert.ok(first.entries.some((entry) => entry.rehabFor === "Left calf"));
    for (const entry of first.entries) store().toggleSet(entry.exerciseId, entry.sets.at(-1)!.id);
    store().finishSession();
    store().clearInjury(store().injuries[0]!.id);
    store().repeatWorkout(store().history[0]!.id);
    assert.ok(store().active!.entries.length > 0);
    assert.ok(store().active!.entries.every((entry) => !entry.rehabFor));
  });
});
