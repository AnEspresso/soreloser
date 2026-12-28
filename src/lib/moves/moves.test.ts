import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATALOG } from "../fitness/catalog.ts";
import { REHAB_MOVES } from "../fitness/rehab-moves.ts";
import { MOVES } from "./moves.ts";
import { boxesOf, drawFrame, namesOf, viewsOf } from "./rig.ts";

const ALL = [...CATALOG, ...REHAB_MOVES];

describe("exercise pictures", () => {
  it("has one for every move, and none for a move that is gone", () => {
    assert.deepEqual(ALL.filter((move) => !MOVES[move.id]).map((move) => move.id), []);
    assert.deepEqual(Object.keys(MOVES).filter((id) => !ALL.some((move) => move.id === id)), []);
  });

  it("draws both sides with real numbers, inside the picture and above the floor", () => {
    for (const { id, primary } of ALL) {
      const move = MOVES[id]!;
      const views = viewsOf(move);
      const boxes = boxesOf(move, views);
      assert.equal(new Set(namesOf(move)).size, 2, id);
      views.forEach((view, side) => {
        const [x, y, width, height] = boxes[side]!;
        for (const t of [0, 0.4, 1]) {
          for (const { shapes } of drawFrame(move, view, t, primary)) {
            for (const shape of shapes) {
              assert.ok(shape.pts.length > 1 && shape.pts.flat().every(Number.isFinite), id);
              if (move.focus || shape.w || !["skin", "shirt", "shorts", "shoe", "hair"].includes(shape.tone)) continue;
              for (const [px, py] of shape.pts) {
                assert.ok(px >= x && px <= x + width && py >= y && py <= y + height, `${id} leaves its picture at ${px}, ${py}`);
                if (!side) assert.ok(py < 119, `${id} goes through the floor at ${py.toFixed(1)}`);
              }
            }
          }
        }
      });
    }
  });

  it("shows the muscle at work from at least one side", () => {
    for (const { id, primary } of ALL) {
      const move = MOVES[id]!;
      const seen = viewsOf(move).some((view) => [0, 1].some((t) => drawFrame(move, view, t, primary).some(({ shapes }) => shapes.some((shape) => shape.tone === "work"))));
      assert.ok(seen, id);
    }
  });
});

describe("explanations", () => {
  it("say how to set up, how to move and what to watch for, briefly", () => {
    for (const { id, cues } of ALL) {
      assert.equal(cues.length, 3, id);
      assert.ok(cues.every((cue) => /^[A-Z].*\.$/.test(cue)), id);
      assert.ok(cues.join(" ").split(" ").length <= 55, `${id} is long`);
    }
  });
});
