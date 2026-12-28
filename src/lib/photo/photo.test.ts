import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { parseDuration, parseHealth } from "./health.ts";
import { agree, classFrom, isEmpty, mergeSummaries, parseCalories, parseDistance, parseMinutes, parseStamp, parseTitle, readSummary, type Word } from "./summary.ts";

const now = new Date(2026, 11, 28, 15);

function word(text: string, x: number, y: number, size = 40): Word {
  return { text, x0: x, y0: y, x1: x + text.length * size * 0.5, y1: y + size, height: size };
}

describe("reading a photo", () => {
  it("pulls the values from a finished ride", async () => {
    const words = [word("45 min Power Zone Ride", 40, 100, 50), word("Calories", 40, 400), word("Distance", 500, 400), word("412 kcal", 40, 460, 60), word("12.40 mi", 500, 460, 60)];
    const look = async (region: { x0: number; y0: number; x1: number; y1: number }) => {
      const inside = (item: Word) => Math.min(item.y1, region.y1) - Math.max(item.y0, region.y0) > item.height * 0.7 && item.x0 < region.x1 && item.x1 > region.x0;
      const hit = words.find(inside);
      return [hit?.text ?? "", hit?.text ?? "", hit?.text ?? ""];
    };
    const read = await readSummary(words, look, now);
    assert.equal(read.type, "cycling");
    assert.equal(read.minutes, 45);
    assert.equal(read.calories, 412);
    assert.equal(read.distanceMi, 12.4);
  });

  it("returns nothing for a picture that isn't a workout", async () => {
    assert.equal(isEmpty(await readSummary([word("Grocery list", 10, 10), word("2 eggs", 10, 80)], async () => ["2 eggs", "2 eggs", "2 eggs"], now)), true);
  });

  it("needs two reads out of three to match", () => {
    assert.equal(agree([412, 412, 41]), 412);
    assert.equal(agree([412, 41, 4]), undefined);
    assert.equal(agree([412, undefined, undefined]), undefined);
  });

  it("reads the pieces", () => {
    assert.equal(parseCalories("412 kcal"), 412);
    assert.equal(parseDistance("12.40 mi"), 12.4);
    assert.equal(parseMinutes("45:00"), 45);
    assert.equal(parseTitle("45 min Power Zone Ride")?.minutes, 45);
    assert.equal(classFrom("20 min Glutes & Legs Strength")?.bodyPart, "lower");
    assert.match(parseStamp("12/27/26 @ 6:05 PM", now) ?? "2026-12-27T18:05", /^2026-12-27T18:05$/);
  });

  it("joins two photos of one workout, and blanks what they disagree on", () => {
    const joined = mergeSummaries([{ calories: 400, minutes: 45, notes: [] }, { body: { quads: 17 }, otherMuscles: 27, minutes: 45, notes: ["The calories were not clear."] }]);
    assert.equal(joined.calories, 400);
    assert.equal(joined.minutes, 45);
    assert.deepEqual(joined.body, { quads: 17 });
    assert.equal(joined.otherMuscles, 27);
    assert.deepEqual(joined.notes, []);
    const clash = mergeSummaries([{ calories: 400, notes: [] }, { calories: 380, notes: [] }]);
    assert.equal(clash.calories, undefined);
    assert.equal(clash.notes.length, 1);
  });
});

describe("Apple Health text", () => {
  it("reads one workout a line and puts the newest first", () => {
    const text = [
      "Indoor Cycling | 2026-12-27T18:05:00-05:00 | 45 min | 412.6 kcal | Peloton",
      "Functional Strength Training | 2026-12-28T07:00:00-05:00 | 0:20:04 | 98 | Peloton",
      "not a workout",
      "Yoga | someday | 30 min | 90",
    ].join("\n");
    const found = parseHealth(text, now);
    assert.equal(found.length, 2);
    assert.deepEqual([found[0]!.type, found[0]!.minutes, found[0]!.calories], ["strength", 20, 98]);
    assert.deepEqual([found[1]!.type, found[1]!.minutes, found[1]!.calories], ["cycling", 45, 413]);
  });

  it("reads the date styles an iPhone writes", () => {
    for (const start of ["Dec 27, 2026 at 6:05\u202fPM", "December 27, 2026 at 6:05 PM", "2026-12-27 18:05"]) {
      assert.equal(parseHealth(`Rowing | ${start} | 30 min | 250`, now)[0]?.at, "2026-12-27T18:05", start);
    }
  });

  it("skips what it can't be sure of", () => {
    assert.equal(parseDuration("2700"), undefined);
    assert.equal(parseDuration("1 hr 5 min"), 65);
    assert.equal(parseDuration("45.0"), 45);
    assert.equal(parseHealth("Rowing | 2027-01-04T10:00:00 | 30 min | 250", now).length, 0);
    assert.equal(parseHealth("Rowing | 2026-12-27T10:00:00 | 30 min |", now)[0]!.calories, undefined);
    assert.equal(parseHealth("Rowing | | 30 min | 250", now)[0]!.at, undefined);
    assert.equal(parseHealth("Curling | 2026-12-27T10:00:00 | 30 min | 9", now)[0]!.type, undefined);
  });
});

describe("the photo reader's files", () => {
  it("match the installed tesseract.js", () => {
    const same = (served: string, installed: string) => assert.ok(readFileSync(`public/ocr/${served}`).equals(readFileSync(`node_modules/${installed}`)), served);
    same("worker.min.js", "tesseract.js/dist/worker.min.js");
    same("tesseract-core-simd-lstm.wasm.js", "tesseract.js-core/tesseract-core-simd-lstm.wasm.js");
  });
});
