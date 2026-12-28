import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATALOG, createCustom, getExercise } from "./catalog.ts";
import { buildWorkout, freshnessMap, hasLifting, preset, sessionsThisWeek } from "./engine.ts";
import { isInjury, MUSCLE_SITES, REGIONS, restrictionFor, SITES, siteLoad, suggestedPhase, type Injury } from "./injuries.ts";
import { REHAB_MOVES } from "./rehab-moves.ts";
import { buildRehab, painWarning, programIds, rehabHold, rehabMovesFor, seeSomeone } from "./rehab.ts";
import { sampleProfile } from "./sample.ts";
import type { Profile, Workout } from "./types.ts";

const now = new Date(2026, 11, 28, 12);
const gym: Profile = { ...sampleProfile(now), ...preset("gym"), level: "intermediate" };

function injury(patch: Partial<Injury> = {}): Injury {
  return {
    id: "a",
    region: "hamstring",
    side: "left",
    onset: "outside",
    phase: "careful",
    pain: 3,
    noticedAt: now.toISOString(),
    note: "",
    createdAt: now.toISOString(),
    checks: [{ at: now.toISOString(), pain: 3 }],
    ...patch,
  };
}

const move = (id: string) => getExercise(id)!;

describe("muscle injuries", () => {
  it("keeps every lift that works a pulled hamstring out while it is out", () => {
    const hurt = [injury({ phase: "out" })];
    for (const id of ["bb-deadlift", "bb-rdl", "mach-curl", "bw-nordic", "kb-swing"]) assert.equal(restrictionFor(move(id), hurt), "avoid", id);
    for (const id of ["bb-bench", "db-curl", "mach-extension"]) assert.equal(restrictionFor(move(id), hurt), "ok", id);
  });

  it("lets helpers back in lighter when careful, and still holds direct work", () => {
    const hurt = [injury({ region: "bicep" })];
    assert.equal(restrictionFor(move("db-curl"), hurt), "avoid");
    assert.equal(restrictionFor(move("bb-row"), hurt), "light");
  });

  it("never plans a blocked lift, for any site, phase or split", () => {
    for (const region of SITES) {
      for (const phase of ["out", "careful", "test"] as const) {
        const hurt = [injury({ region, phase })];
        for (let nonce = 0; nonce < 4; nonce++) {
          const workout = buildWorkout(gym, [], now, nonce, hurt);
          const lifts = workout.entries.filter((entry) => !entry.rehabFor);
          assert.ok(lifts.length >= 3, `${region} ${phase} has ${lifts.length} lifts`);
          for (const entry of lifts) assert.notEqual(restrictionFor(move(entry.exerciseId), hurt), "avoid", `${region} ${phase} ${entry.exerciseId}`);
          const tests = lifts.filter((entry) => restrictionFor(move(entry.exerciseId), hurt) === "test");
          assert.ok(tests.length <= 1, `${region} has ${tests.length} tests`);
        }
      }
    }
  });

  it("gives custom single-joint moves a joint load", () => {
    const custom = createCustom({ name: "Preacher curl", primary: "biceps", kit: "barbell", compound: false });
    assert.equal(siteLoad(custom, "elbow"), 2);
    assert.equal(restrictionFor(custom, [injury({ region: "elbow", phase: "out" })]), "avoid");
  });

  it("starts in the out phase when it hurt during or outside training at 4 or more", () => {
    assert.equal(suggestedPhase(4, "outside", 0), "out");
    assert.equal(suggestedPhase(2, "outside", 0), "careful");
  });

  it("still accepts an injury saved before muscles and rehab existed", () => {
    const old = { id: "x", region: "knee", side: "right", onset: "next-day", phase: "careful", pain: 2, noticedAt: now.toISOString(), note: "", createdAt: now.toISOString(), checks: [] };
    assert.equal(isInjury(old), true);
    assert.ok(buildRehab([old as Injury], gym.equipment).length > 0);
    assert.equal(isInjury({ ...old, region: "spleen" }), false);
  });
});

describe("rehab", () => {
  it("has a real move, with a source and a dose, behind every id", () => {
    for (const site of [...REGIONS, ...MUSCLE_SITES]) {
      for (const phase of ["out", "careful", "test"] as const) {
        for (const id of programIds(site, phase)) assert.ok(getExercise(id)?.rehab, `${site} ${phase} ${id}`);
      }
      assert.ok(seeSomeone(site).length >= 2);
    }
    for (const item of REHAB_MOVES) {
      assert.match(item.rehab!.source.url, /^https:\/\//, item.id);
      assert.ok(item.rehab!.sets >= 1 && item.rehab!.sets <= 4 && item.rehab!.reps >= 1, item.id);
      assert.ok(!CATALOG.some((other) => other.id === item.id), `${item.id} is offered as a lift`);
    }
  });

  it("finds at least one move for every site and phase with no equipment", () => {
    for (const region of SITES) {
      for (const phase of ["out", "careful", "test"] as const) {
        assert.ok(rehabMovesFor(injury({ region, phase }), ["bodyweight"]).length >= 1, `${region} ${phase}`);
      }
    }
  });

  it("goes first in the workout and names the injury", () => {
    const workout = buildWorkout(gym, [], now, 1, [injury()]);
    assert.equal(workout.entries[0]!.rehabFor, "Left hamstring");
    const lastRehab = workout.entries.map((entry) => Boolean(entry.rehabFor)).lastIndexOf(true);
    assert.ok(workout.entries.slice(0, lastRehab + 1).every((entry) => entry.rehabFor));
  });

  it("waits when pain is 6 or more, has jumped by 2, or rehab is off", () => {
    const at = now.toISOString();
    assert.equal(rehabHold(injury({ pain: 6 })), "severe");
    assert.equal(rehabHold(injury({ pain: 5, checks: [{ at, pain: 3 }, { at, pain: 5 }] })), "rising");
    assert.equal(rehabHold(injury({ rehab: false })), "off");
    assert.equal(rehabHold(injury()), null);
    assert.equal(buildRehab([injury({ pain: 7 })], gym.equipment).length, 0);
    assert.match(painWarning(injury({ pain: 7 }))!, /doctor or physical therapist/);
    assert.match(painWarning(injury({ pain: 4, checks: [{ at, pain: 3 }, { at, pain: 4 }] }))!, /up a little/);
    assert.equal(painWarning(injury()), null);
    assert.equal(buildRehab([injury({ phase: "clear" })], gym.equipment).length, 0);
  });

  it("leaves out a move that loads a second injury", () => {
    for (const region of SITES) {
      for (const other of SITES) {
        if (region === other) continue;
        const first = injury({ region, phase: "test" });
        const second = injury({ id: "b", region: other, phase: "out" });
        for (const item of rehabMovesFor(first, gym.equipment, [first, second])) {
          assert.ok((item.rehab!.loads[other] ?? 0) < 2, `${item.id} for ${region} loads ${other}`);
        }
      }
    }
  });

  it("stays short and never repeats a move", () => {
    const hurt = SITES.map((region, index) => injury({ id: String(index), region }));
    const entries = buildRehab(hurt, gym.equipment);
    assert.ok(entries.length <= 5);
    assert.equal(new Set(entries.map((entry) => entry.exerciseId)).size, entries.length);
  });

  it("doesn't count as lifting", () => {
    const entries = buildRehab([injury()], gym.equipment).map((entry) => ({ ...entry, sets: entry.sets.map((set) => ({ ...set, completed: true })) }));
    const workout: Workout = { ...buildWorkout(gym, [], now, 1), status: "done", finishedAt: now.toISOString(), entries };
    assert.equal(hasLifting(workout), false);
    assert.equal(sessionsThisWeek([workout], now), 0);
    assert.ok(Object.values(freshnessMap([workout], now)).every((score) => score === 100));
  });
});
