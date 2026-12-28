import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  dayKey,
  defaultWorkSchedule,
  recommendSchedule,
  type Hold,
  type WorkSchedule,
} from "./schedule.ts";

const profile = { daysPerWeek: 4, minutes: 60, trainingDays: [1, 2, 4, 5] };

function at(year: number, month: number, day: number, hour = 10, minute = 0): Date {
  return new Date(year, month - 1, day, hour, minute, 0, 0);
}

function plan(now: Date, holds: Hold[] = [], schedule: WorkSchedule = defaultWorkSchedule(), history: { finishedAt?: string }[] = []) {
  return recommendSchedule({ now, profile, history, schedule, holds });
}

describe("recommendSchedule", () => {
  it("keeps the preferred weekdays when work ends and nothing is in the way", () => {
    const now = at(2026, 9, 21, 8);
    assert.equal(now.getDay(), 1);
    const result = plan(now);
    const byDay = Object.fromEntries(result.days.filter((day) => day.date <= "2026-09-27").map((day) => [day.date, day.kind]));
    assert.deepEqual(byDay, {
      "2026-09-21": "train",
      "2026-09-22": "train",
      "2026-09-23": "rest",
      "2026-09-24": "train",
      "2026-09-25": "train",
      "2026-09-26": "rest",
      "2026-09-27": "rest",
    });
    const monday = result.days[0]!;
    assert.equal(monday.startMin, 18 * 60);
    assert.equal(monday.endMin, 19 * 60);
    assert.match(monday.reason, /After work/);
  });

  it("moves a day when an evening meeting eats the after-work window", () => {
    const now = at(2026, 9, 21, 8);
    const schedule: WorkSchedule = { ...defaultWorkSchedule(), earliestMin: 8 * 60, commuteMin: 20, lunchMin: 30 };
    const holds: Hold[] = [
      {
        id: "a",
        title: "Design review",
        start: at(2026, 9, 22, 17, 30).toISOString(),
        end: at(2026, 9, 22, 20, 30).toISOString(),
      },
    ];
    const result = plan(now, holds, schedule);
    const tuesday = result.days.find((day) => day.date === "2026-09-22");
    const wednesday = result.days.find((day) => day.date === "2026-09-23");
    assert.equal(tuesday?.kind, "blocked");
    assert.match(tuesday?.reason ?? "", /Design review/);
    assert.equal(wednesday?.kind, "train");
    assert.match(result.summary, /Design review/);
  });

  it("does not cram the weekend when the weekday sessions were missed", () => {
    const now = at(2026, 9, 25, 15);
    const result = plan(now);
    const kinds = Object.fromEntries(result.days.slice(0, 7).map((day) => [day.date, day.kind]));
    assert.equal(kinds["2026-09-25"], "train");
    assert.equal(kinds["2026-09-26"], "rest");
    assert.equal(kinds["2026-09-27"], "rest");
    assert.equal(kinds["2026-09-28"], "train");
    assert.equal(kinds["2026-09-29"], "train");
  });

  it("stops recommending once the weekly sessions are logged", () => {
    const now = at(2026, 9, 25, 9);
    const history = ["2026-09-21", "2026-09-22", "2026-09-23", "2026-09-24"].map((day) => ({
      finishedAt: at(Number(day.slice(0, 4)), Number(day.slice(5, 7)), Number(day.slice(8, 10)), 18).toISOString(),
    }));
    const result = plan(now, [], defaultWorkSchedule(), history);
    assert.equal(result.days.find((day) => day.date === dayKey(now))?.kind, "rest");
    assert.match(result.days.find((day) => day.date === dayKey(now))?.reason ?? "", /already cover/);
    assert.equal(result.next?.date, "2026-09-28");
  });
});
