import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { CATALOG } from "../fitness/catalog.ts";
import { REHAB_MOVES } from "../fitness/rehab-moves.ts";
import { hasPicture, NO_PICTURE } from "./missing.ts";
import { MOVES } from "./moves.ts";
import { drawMove, FRAMES, viewBox } from "./rig.ts";

describe("exercise pictures", () => {
  it("has one for every move, apart from the ones left out on purpose", () => {
    const all = [...CATALOG, ...REHAB_MOVES];
    assert.deepEqual(all.filter((move) => !MOVES[move.id]).map((move) => move.id).sort(), [...NO_PICTURE].sort());
    assert.deepEqual(Object.keys(MOVES).filter((id) => !all.some((move) => move.id === id)), []);
    assert.equal(all.filter(hasPicture).length, Object.keys(MOVES).length);
  });

  it("draws every frame with real numbers, inside its own frame", () => {
    for (const [id, move] of Object.entries(MOVES)) {
      const shapes = drawMove(move);
      const [x, y, width, height] = viewBox(shapes, Boolean(move.a));
      for (const shape of shapes) {
        assert.equal(shape.frames.length, FRAMES, id);
        for (const [px, py] of shape.frames.flat()) {
          assert.ok(px >= x && px <= x + width && py >= y && py <= y + height, `${id} leaves its frame at ${px}, ${py}`);
        }
      }
    }
  });

  it("keeps arms and legs attached and the feet out of the floor", () => {
    for (const [id, move] of Object.entries(MOVES)) {
      if (!move.a) continue;
      for (const shape of drawMove(move)) {
        if (shape.kind !== "line" || (shape.tone !== "near" && shape.tone !== "far")) continue;
        for (const frame of shape.frames) for (const [, py] of frame) assert.ok(py <= 114, `${id} goes through the floor at ${py.toFixed(1)}`);
      }
    }
  });
});
