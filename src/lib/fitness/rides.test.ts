import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CardioLog } from "./cardio.ts";
import { getExercise } from "./catalog.ts";
import { buildWorkout, makeEntry, preset } from "./engine.ts";
import { cardioGoal, cardioWeek, isHardOnLegs, isLegLift, rideInTheWay } from "./rides.ts";
import { sampleProfile } from "./sample.ts";
import type { Focus, Profile, Workout } from "./types.ts";
import { formatSets, mostBehind, muscleWeek, SET_TARGET } from "./weekly.ts";

// A Wednesday at noon.
const now = new Date(2026, 11, 30, 12);
const hoursAgo = (hours: number) => new Date(now.getTime() - hours * 36e5).toISOString();
const gym: Profile = { ...sampleProfile(now), ...preset("gym"), split: "upper-lower" };

function ride(patch: Partial<CardioLog> = {}): CardioLog {
  return { id: "r", source: "peloton", type: "cycling", at: hoursAgo(4), minutes: 45, effort: "hard", createdAt: now.toISOString(), ...patch };
}

function done(focus: Focus, at: string, lifts: [string, number, number][], more: Partial<Workout> = {}): Workout {
  return {
    id: at, status: "done", focus, title: focus, reason: "", deload: false, createdAt: at, finishedAt: at, prs: [], ...more,
    entries: lifts.map(([exerciseId, sets, weightLb]) => ({
      exerciseId,
      targetReps: 8,
      sets: Array.from({ length: sets }, (_, index) => ({ id: String(index), weightLb, reps: 8, warmup: false, completed: true, restSec: 90 })),
    })),
  };
}

const legLifts = (workout: Workout) => workout.entries.filter((entry) => isLegLift(getExercise(entry.exerciseId)!));

describe("which rides matter", () => {
  it("counts hard ones and very long moderate ones, and leaves easy ones alone", () => {
    assert.equal(isHardOnLegs(ride()), true);
    assert.equal(isHardOnLegs(ride({ effort: "easy", minutes: 90 })), false);
    assert.equal(isHardOnLegs(ride({ effort: "moderate" })), false);
    assert.equal(isHardOnLegs(ride({ effort: "moderate", minutes: 60 })), true);
    assert.equal(isHardOnLegs(ride({ minutes: 10 })), false);
    assert.equal(isHardOnLegs(ride({ type: "strength", bodyPart: "upper" })), false);
    assert.equal(isHardOnLegs(ride({ type: "strength", bodyPart: "lower" })), true);
    assert.equal(isHardOnLegs(ride({ type: "yoga" })), false);
  });

  it("lets go a day after the ride ends", () => {
    assert.ok(rideInTheWay([ride({ at: hoursAgo(24) })], now));
    assert.equal(rideInTheWay([ride({ at: hoursAgo(25) })], now), null);
    assert.equal(rideInTheWay([ride()], now, ["r"]), null);
    assert.equal(rideInTheWay([ride({ at: hoursAgo(-3) })], now), null);
  });
});

describe("planning around a ride", () => {
  const lastUpper = done("upper", hoursAgo(90), [["bb-bench", 4, 135]]);

  it("moves leg day when the upper body is fresh, then picks it up next", () => {
    assert.equal(buildWorkout(gym, [lastUpper], now, 1).focus, "lower");
    const moved = buildWorkout(gym, [lastUpper], now, 1, [], [ride()]);
    assert.equal(moved.focus, "upper");
    assert.equal(moved.ride?.effect, "moved");
    assert.match(moved.reason, /Legs wait a day/);
    const three: Profile = { ...gym, split: "ppl" };
    const pull = done("pull", hoursAgo(90), [["bb-row", 4, 115]]);
    const push = buildWorkout(three, [pull], now, 1, [], [ride()]);
    assert.equal(push.focus, "push");
    // Without the note, push would be followed by pull, and legs would wait a whole rotation.
    const later = new Date(now.getTime() + 48 * 36e5);
    assert.equal(buildWorkout(three, [pull, { ...push, status: "done", finishedAt: now.toISOString() }], later, 1).focus, "legs");
  });

  it("lightens the legs when there's nowhere to move them", () => {
    const full: Profile = { ...gym, split: "full" };
    const usual = buildWorkout(full, [], now, 1);
    const eased = buildWorkout(full, [], now, 1, [], [ride()]);
    assert.equal(eased.ride?.effect, "lighter");
    assert.deepEqual(eased.entries.map((entry) => entry.exerciseId), usual.entries.map((entry) => entry.exerciseId));
    const working = (entry: Workout["entries"][number]) => entry.sets.filter((set) => !set.warmup);
    for (const [index, entry] of eased.entries.entries()) {
      const before = usual.entries[index]!;
      if (isLegLift(getExercise(entry.exerciseId)!)) {
        assert.equal(entry.eased, true);
        assert.equal(working(entry).length, working(before).length - 1);
        const [light, full] = [working(entry)[0]!.weightLb, working(before)[0]!.weightLb];
        if (full >= 50) assert.ok(light < full && light >= full * 0.84, `${entry.exerciseId} ${full} to ${light}`);
      } else {
        assert.equal(entry.eased, undefined);
        assert.equal(working(entry).length, working(before).length);
      }
    }
  });

  it("does nothing for an easy ride, or once the person says so", () => {
    for (const plan of [buildWorkout(gym, [lastUpper], now, 1, [], [ride({ effort: "easy" })]), buildWorkout(gym, [lastUpper], now, 1, [], [ride()], ["r"])]) {
      assert.equal(plan.ride, undefined);
      assert.ok(legLifts(plan).every((entry) => !entry.eased));
    }
  });

  it("goes back to full weight after a lighter day, instead of building on it", () => {
    const heavy = done("full", hoursAgo(24 * 9), [["bb-squat", 4, 200]]);
    const light = done("full", hoursAgo(24 * 5), [["bb-squat", 3, 180]]);
    light.entries[0]!.eased = true;
    const squat = getExercise("bb-squat")!;
    const top = (history: Workout[]) => makeEntry(squat, gym, history, false).sets.at(-1)!.weightLb;
    assert.equal(top([heavy, light]), top([heavy]));
    assert.ok(top([heavy, light]) >= 200);
  });
});

describe("cardio minutes", () => {
  it("doubles the hard ones, halves a bootcamp, and leaves out yoga and last week", () => {
    const logs = [ride({ minutes: 30 }), ride({ id: "e", effort: "easy", minutes: 40 }), ride({ id: "m", effort: "moderate", minutes: 20 }), ride({ id: "b", type: "bike-bootcamp", effort: "easy", minutes: 30 }), ride({ id: "y", type: "yoga", minutes: 60 }), ride({ id: "o", at: hoursAgo(24 * 7) })];
    assert.deepEqual(cardioWeek(logs, now), { easy: 75, hard: 30, counted: 135 });
  });

  it("splits a goal so easy plus twice the hard reaches it", () => {
    for (const total of [75, 150, 225, 300]) {
      const goal = cardioGoal(total);
      assert.ok(Math.abs(goal.easy + goal.hard * 2 - total) <= 5, String(total));
    }
  });
});

describe("weekly sets", () => {
  it("counts a lift for its main muscle, half for helpers, and keeps class minutes apart", () => {
    const history = [done("upper", hoursAgo(20), [["bb-bench", 4, 135], ["bb-close-grip", 3, 115]]), done("upper", hoursAgo(24 * 8), [["bb-bench", 9, 135]])];
    const rows = Object.fromEntries(muscleWeek(history, [ride({ minutes: 45 })], [], now).map((row) => [row.muscle, row]));
    assert.equal(rows.chest!.sets, 4 + 1.5);
    assert.equal(rows.triceps!.sets, 3 + 2);
    assert.equal(rows.shoulders!.sets, 2);
    assert.equal(rows.quads!.sets, 0);
    assert.equal(rows.quads!.classMinutes, 45);
    assert.equal(rows.chest!.classMinutes, 0);
    assert.equal(formatSets(5.5), "5.5");
  });

  it("leaves out warm-ups, skipped sets and rehab", () => {
    const workout = done("upper", hoursAgo(20), [["bb-bench", 4, 135], ["rehab-wall-pushup", 2, 0]]);
    workout.entries[0]!.sets[0]!.warmup = true;
    workout.entries[0]!.sets[1]!.completed = false;
    assert.equal(muscleWeek([workout], [], [], now).find((row) => row.muscle === "chest")!.sets, 2);
  });

  it("doesn't call a hurt muscle behind", () => {
    const injury = { id: "i", region: "hamstring" as const, side: "left" as const, onset: "outside" as const, phase: "out" as const, pain: 3, noticedAt: "", note: "", createdAt: "", checks: [] };
    const rows = muscleWeek([], [], [injury], now);
    assert.equal(rows.find((row) => row.muscle === "hamstrings")!.resting, true);
    assert.equal(mostBehind(rows, SET_TARGET.hypertrophy).includes("hamstrings"), false);
  });
});
