import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATALOG, createCustom, getExercise } from "./catalog.ts";
import { countLabel, countSuffix, loadCaption } from "./engine.ts";
import { REHAB_MOVES } from "./rehab-moves.ts";

const lift = (id: string) => getExercise(id)!;

describe("reps for each side", () => {
  it("says so on moves done one side at a time", () => {
    assert.equal(countLabel(lift("db-row")), "reps each side");
    assert.equal(countSuffix(lift("db-split")), " each side");
    assert.equal(countLabel(lift("rehab-balance")), "sec each side");
    assert.equal(countSuffix(lift("bb-bench")), "");
    assert.equal(countLabel(lift("bw-plank")), "sec");
  });

  it("catches every move whose name or cues give it away", () => {
    const hint = /one-arm|single-leg|split squat|lunge|side-lying|side plank|the other (leg|knee|hand)|the opposite leg|good (arm|side)|sore (leg|elbow)|free hand/i;
    const missed = [...CATALOG, ...REHAB_MOVES].filter((move) => !move.perSide && hint.test([move.name, ...move.cues].join(" ")));
    assert.deepEqual(missed.map((move) => move.id), []);
  });

  it("says each hand only when there is a weight in each hand", () => {
    assert.equal(loadCaption(lift("db-incline")), "each hand");
    assert.equal(loadCaption(lift("db-split")), "each hand");
    assert.equal(loadCaption(lift("db-row")), null);
  });

  it("lets a custom move be one-sided", () => {
    assert.equal(createCustom({ name: "Pistol squat", primary: "quads", kit: "bodyweight", compound: true, perSide: true }).perSide, true);
  });

  it("never says each side twice", () => {
    for (const move of REHAB_MOVES) assert.ok(!(move.perSide && /each side/.test(move.rehab?.tempo ?? "")), move.id);
  });
});
