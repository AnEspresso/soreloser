import { addDays, startOfWeek } from "date-fns";
import type { Profile } from "./types.ts";

export type TrainWindow = "before" | "lunch" | "after" | "open";

export interface WorkSchedule {
  workDays: number[];
  startMin: number;
  endMin: number;
  commuteMin: number;
  lunchStartMin: number;
  lunchMin: number;
  preference: TrainWindow;
  earliestMin: number;
  latestStartMin: number;
}

export interface Hold {
  id: string;
  title: string;
  start: string;
  end: string;
}

export interface DayAdvice {
  date: string;
  day: number;
  kind: "train" | "rest" | "done" | "blocked";
  startMin: number | null;
  endMin: number | null;
  window: TrainWindow | null;
  reason: string;
}

export interface TrainingPlan {
  days: DayAdvice[];
  next: DayAdvice | null;
  summary: string;
  usingHolds: boolean;
}

interface Span {
  start: number;
  end: number;
}

interface Interval extends Span {
  title: string;
}

interface WindowOpt {
  span: Span;
  label: TrainWindow;
}

const DAY_MS = 86_400_000;
const ORDER: Record<TrainWindow, TrainWindow[]> = {
  before: ["before", "after", "lunch", "open"],
  lunch: ["lunch", "after", "before", "open"],
  after: ["after", "before", "lunch", "open"],
  open: ["open", "after", "before", "lunch"],
};

const WINDOW_NAME: Record<TrainWindow, string> = {
  before: "before-work",
  lunch: "lunch",
  after: "after-work",
  open: "open",
};

export function defaultWorkSchedule(): WorkSchedule {
  return {
    workDays: [1, 2, 3, 4, 5],
    startMin: 9 * 60,
    endMin: 17 * 60 + 30,
    commuteMin: 30,
    lunchStartMin: 12 * 60,
    lunchMin: 45,
    preference: "after",
    earliestMin: 6 * 60,
    latestStartMin: 20 * 60,
  };
}

export function sanitizeSchedule(input: Partial<WorkSchedule> | null | undefined, base?: WorkSchedule): WorkSchedule {
  const current = base ?? defaultWorkSchedule();
  const next: WorkSchedule = { ...current, ...(input ?? {}) };
  next.commuteMin = clamp(Math.round(next.commuteMin), 0, 120);
  next.lunchMin = clamp(Math.round(next.lunchMin), 0, 180);
  next.startMin = clamp(Math.round(next.startMin), 0, 23 * 60);
  next.endMin = clamp(Math.round(next.endMin), 0, 24 * 60);
  if (next.endMin <= next.startMin) next.endMin = Math.min(24 * 60, next.startMin + 60);
  next.earliestMin = clamp(Math.round(next.earliestMin), 0, 23 * 60);
  next.latestStartMin = clamp(Math.round(next.latestStartMin), 0, 23 * 60);
  if (next.latestStartMin <= next.earliestMin) next.latestStartMin = Math.min(23 * 60, next.earliestMin + 60);
  next.lunchStartMin = clamp(Math.round(next.lunchStartMin), 0, 23 * 60);
  next.workDays = [...new Set(next.workDays.filter((day) => day >= 0 && day <= 6))];
  if (next.preference !== "before" && next.preference !== "lunch" && next.preference !== "after" && next.preference !== "open") {
    next.preference = "after";
  }
  return next;
}

export function dayKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseDayKey(key: string): Date {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year || 1970, (month || 1) - 1, day || 1);
}

export function formatMin(min: number): string {
  const day = 24 * 60;
  const wrapped = ((Math.round(min) % day) + day) % day;
  const hour = Math.floor(wrapped / 60);
  const minute = wrapped % 60;
  const suffix = hour >= 12 ? "pm" : "am";
  const h12 = hour % 12 || 12;
  return `${h12}:${minute.toString().padStart(2, "0")}${suffix}`;
}

export function recommendSchedule(input: {
  now: Date;
  profile: Pick<Profile, "daysPerWeek" | "minutes" | "trainingDays">;
  history: { finishedAt?: string }[];
  schedule: WorkSchedule;
  holds: Hold[];
  horizonDays?: number;
}): TrainingPlan {
  const schedule = sanitizeSchedule(input.schedule);
  const now = input.now;
  const horizon = input.horizonDays ?? 14;
  const duration = clamp(input.profile.minutes || 60, 20, 180);
  const goal = clamp(input.profile.daysPerWeek || 4, 1, 6);
  const usingHolds = input.holds.length > 0;
  const doneKeys = new Set(
    input.history
      .filter((workout) => workout.finishedAt)
      .map((workout) => dayKey(new Date(workout.finishedAt!))),
  );

  const drafts: Draft[] = [];
  for (let offset = 0; offset < horizon; offset++) {
    const date = addDays(startOfDay(now), offset);
    drafts.push(draftDay(date, now, schedule, duration, input.profile.trainingDays, input.holds, doneKeys.has(dayKey(date))));
  }

  for (const day of drafts) {
    day.trainedYesterday = doneKeys.has(dayKey(addDays(day.date, -1)));
  }

  const chosen = new Set<string>();
  const weekStart = startOfWeek(startOfDay(now), { weekStartsOn: 1 });
  for (let week = 0; week < 3; week++) {
    const start = addDays(weekStart, week * 7);
    const end = addDays(start, 7);
    const slice = drafts.filter((day) => day.date >= start && day.date < end);
    if (!slice.length) continue;
    const already = input.history.filter((workout) => {
      if (!workout.finishedAt) return false;
      const when = new Date(workout.finishedAt);
      return when >= start && when < end;
    }).length;
    const need = Math.max(0, goal - already);
    for (const key of pickDays(slice, need)) chosen.add(key);
  }

  const days = drafts.map((day) => {
    const start = startOfWeek(day.date, { weekStartsOn: 1 });
    const end = addDays(start, 7);
    const logged = input.history.filter((workout) => {
      if (!workout.finishedAt) return false;
      const when = new Date(workout.finishedAt);
      return when >= start && when < end;
    }).length;
    const added = drafts.filter((item) => item.date >= start && item.date < end && chosen.has(item.dateKey) && !item.done).length;
    return advise(day, chosen.has(day.dateKey), goal, duration, schedule, logged + added >= goal);
  });
  const next = days.find((day) => day.kind === "train") ?? null;
  return { days, next, summary: summarize(days, next, goal, usingHolds), usingHolds };
}

interface Draft {
  date: Date;
  dateKey: string;
  day: number;
  past: boolean;
  done: boolean;
  preferred: boolean;
  fit: Fit | null;
  intervals: Interval[];
  heavy: boolean;
  trainedYesterday: boolean;
  daysSince: number | null;
}

interface Fit {
  slot: Span;
  how: TrainWindow;
  compromise: boolean;
  avoided: string[];
}

function draftDay(
  date: Date,
  now: Date,
  schedule: WorkSchedule,
  duration: number,
  trainingDays: number[],
  holds: Hold[],
  done: boolean,
): Draft {
  const key = dayKey(date);
  const intervals = holds.flatMap((hold) => clipHold(hold, date));
  const nowMin = now.getHours() * 60 + now.getMinutes();
  const today = key === dayKey(now);
  const windows = candidateWindows(schedule, date.getDay(), duration).map((window) =>
    today ? clipWindowToNow(window, nowMin, duration) : window,
  ).filter((window): window is WindowOpt => window != null);
  const fit = fitWindow(windows, intervals, duration, schedule.preference);
  const busyDay = intervals.reduce((sum, interval) => {
    const start = Math.max(interval.start, 8 * 60);
    const end = Math.min(interval.end, 18 * 60);
    return sum + Math.max(0, end - start);
  }, 0);
  return {
    date,
    dateKey: key,
    day: date.getDay(),
    past: !today && date < startOfDay(now),
    done,
    preferred: trainingDays.includes(date.getDay()),
    fit,
    intervals,
    heavy: busyDay >= 300,
    trainedYesterday: false,
    daysSince: null,
  };
}

function advise(day: Draft, selected: boolean, goal: number, duration: number, schedule: WorkSchedule, quotaMet: boolean): DayAdvice {
  const name = day.date.toLocaleDateString("en-US", { weekday: "long" });
  if (day.done) {
    return { date: day.dateKey, day: day.day, kind: "done", startMin: null, endMin: null, window: null, reason: "Already logged." };
  }
  if (day.past) {
    return { date: day.dateKey, day: day.day, kind: "rest", startMin: null, endMin: null, window: null, reason: "That day has passed." };
  }
  if (selected && day.fit) {
    const range = `${formatMin(day.fit.slot.start)}–${formatMin(day.fit.slot.end)}`;
    return {
      date: day.dateKey,
      day: day.day,
      kind: "train",
      startMin: day.fit.slot.start,
      endMin: day.fit.slot.end,
      window: day.fit.how,
      reason: trainReason(name, range, day, schedule),
    };
  }
  if (!day.fit) {
    return {
      date: day.dateKey,
      day: day.day,
      kind: "blocked",
      startMin: null,
      endMin: null,
      window: null,
      reason: blockedReason(name, day, schedule, duration),
    };
  }
  if (quotaMet) {
    return {
      date: day.dateKey,
      day: day.day,
      kind: "rest",
      startMin: day.fit.slot.start,
      endMin: day.fit.slot.end,
      window: day.fit.how,
      reason: `Rest. ${goal} sessions already cover this week.`,
    };
  }
  if (day.trainedYesterday && goal <= 4) {
    return {
      date: day.dateKey,
      day: day.day,
      kind: "rest",
      startMin: day.fit.slot.start,
      endMin: day.fit.slot.end,
      window: day.fit.how,
      reason: `Rest. You trained yesterday, and ${goal} days a week lands better with a day between.`,
    };
  }
  return {
    date: day.dateKey,
    day: day.day,
    kind: "rest",
    startMin: day.fit.slot.start,
    endMin: day.fit.slot.end,
    window: day.fit.how,
    reason: day.preferred
      ? `${name} is open ${formatMin(day.fit.slot.start)}–${formatMin(day.fit.slot.end)}, but the week spaces better around it.`
      : `Leave ${name}. ${formatMin(day.fit.slot.start)} is free if you want an extra session.`,
  };
}

function pickDays(days: Draft[], need: number): string[] {
  const pool = days.filter((day) => !day.past && !day.done && day.fit);
  if (need <= 0 || pool.length === 0) return [];
  const lastDone = [...days].reverse().find((day) => day.done);
  for (const day of pool) {
    const prevKey = dayKey(addDays(day.date, -1));
    day.trainedYesterday = day.trainedYesterday || days.some((item) => item.done && item.dateKey === prevKey);
    day.daysSince = lastDone ? Math.round((startOfDay(day.date).getTime() - startOfDay(lastDone.date).getTime()) / DAY_MS) : day.daysSince;
  }
  const count = catchupCount(pool, need);
  if (count <= 0) return [];
  if (count >= pool.length) return pool.map((day) => day.dateKey);
  const blockedPreferred = days.filter((day) => day.preferred && !day.done && !day.past && !day.fit).map((day) => weekIndex(day.date));
  let best: { keys: string[]; score: number; order: number[] } | null = null;
  for (const combo of combinations(pool, count)) {
    let score = combo.reduce((sum, day) => sum + dayScore(day, blockedPreferred), 0);
    const marks = [
      ...days.filter((day) => day.done).map((day) => weekIndex(day.date)),
      ...combo.map((day) => weekIndex(day.date)),
    ].sort((a, b) => a - b);
    for (let index = 1; index < marks.length; index++) {
      const gap = marks[index]! - marks[index - 1]!;
      if (gap === 1) score -= need >= 5 ? 4 : 18;
      if (gap >= 4) score -= 8;
    }
    const order = combo.map((day) => day.date.getTime());
    if (!best || score > best.score || (score === best.score && earlier(order, best.order))) {
      best = { keys: combo.map((day) => day.dateKey), score, order };
    }
  }
  return best?.keys ?? [];
}

function catchupCount(pool: Draft[], need: number): number {
  let count = Math.min(need, pool.length);
  const preferred = pool.filter((day) => day.preferred);
  if (count === pool.length && preferred.length > 0 && preferred.length < pool.length) count = preferred.length;
  if (preferred.length === 0) count = Math.min(count, 1);
  return count;
}

function dayScore(day: Draft, blockedPreferred: number[]): number {
  let score = day.fit?.compromise ? 8 : 24;
  if (day.preferred) score += 30;
  if (day.heavy) score -= 14;
  if (day.trainedYesterday) score -= 16;
  if (day.daysSince === 2) score += 6;
  if (blockedPreferred.some((index) => Math.abs(index - weekIndex(day.date)) === 1)) score += 22;
  return score;
}

function trainReason(name: string, range: string, day: Draft, schedule: WorkSchedule): string {
  const fit = day.fit!;
  const work = schedule.workDays.includes(day.day);
  const clear = clashPhrase(fit.avoided);
  if (!work) return `${name} is off. ${range} stays out of the rest of the day.${clear}`;
  if (fit.how === "after" && !fit.compromise) return `After work, ${range}. Home around ${formatMin(schedule.endMin + schedule.commuteMin)}.${clear}`;
  if (fit.how === "before" && fit.compromise) return `The evening is blocked, so ${range} before work.${clear}`;
  if (fit.how === "before") return `Before work, ${range}.${clear}`;
  if (fit.how === "lunch" && fit.compromise) return `The longer windows are taken, so this fits lunch, ${range}.${clear}`;
  if (fit.how === "lunch") return `Lunch, ${range}.${clear}`;
  if (fit.compromise) return `${range}. The ${WINDOW_NAME[schedule.preference]} window does not fit.${clear}`;
  return `${range}.${clear}`;
}

function blockedReason(name: string, day: Draft, schedule: WorkSchedule, duration: number): string {
  const work = schedule.workDays.includes(day.day);
  const preferred = candidateWindows(schedule, day.day, duration).find((window) => window.label === schedule.preference)
    ?? candidateWindows(schedule, day.day, duration)[0];
  const hitter = preferred
    ? day.intervals.find((interval) => overlaps(interval, preferred.span) && interval.title !== "Busy")
    : undefined;
  if (hitter && work && schedule.preference === "after") {
    return `${cleanTitle(hitter.title)} runs through the after-work window on ${name}.`;
  }
  if (hitter) return `${cleanTitle(hitter.title)} covers the opening on ${name}.`;
  if (work && schedule.preference === "lunch" && schedule.lunchMin < duration) {
    return `Lunch is ${schedule.lunchMin} minutes, short of a ${duration}-minute session, and the other windows are full.`;
  }
  if (work) return `No ${duration}-minute gap ${WINDOW_NAME[schedule.preference] === "open" ? "around work" : WINDOW_NAME[schedule.preference]} on ${name}.`;
  return `No ${duration}-minute opening on ${name}.`;
}

function summarize(days: DayAdvice[], next: DayAdvice | null, goal: number, usingHolds: boolean): string {
  const train = days.filter((day) => day.kind === "train");
  const source = usingHolds ? "Work hours and your conflicts" : "Work hours";
  if (!next) {
    const done = days.filter((day) => day.kind === "done").length;
    if (done >= goal) return `${source} agree: this week's ${goal} sessions are already in.`;
    return `${source} don't leave a long enough opening in the next two weeks.`;
  }
  const when = next.startMin == null ? parseDayKey(next.date).toLocaleDateString("en-US", { weekday: "long" }) : `${parseDayKey(next.date).toLocaleDateString("en-US", { weekday: "long" })} ${formatMin(next.startMin)}`;
  const weekOfNext = startOfWeek(parseDayKey(next.date), { weekStartsOn: 1 });
  const namesIn = (start: Date) =>
    train
      .filter((day) => {
        const date = parseDayKey(day.date);
        return date >= start && date < addDays(start, 7);
      })
      .map((day) => parseDayKey(day.date).toLocaleDateString("en-US", { weekday: "short" }));
  const names = namesIn(weekOfNext);
  const following = names.length < goal ? namesIn(addDays(weekOfNext, 7)) : [];
  const lineup = following.length ? `${names.join(", ")}. Then ${following.join(", ")}` : names.join(", ");
  const blocked = days.find((day) => day.kind === "blocked" && day.reason && !day.reason.startsWith("That day"));
  const tail = blocked ? ` ${blocked.reason}` : "";
  return `${source} point to ${when}. Next up: ${lineup}.${tail}`;
}

function candidateWindows(schedule: WorkSchedule, day: number, duration: number): WindowOpt[] {
  const windows: WindowOpt[] = [];
  const latestEnd = Math.min(24 * 60, schedule.latestStartMin + duration);
  if (schedule.workDays.includes(day)) {
    const beforeEnd = schedule.startMin - schedule.commuteMin;
    pushWindow(windows, schedule.earliestMin, beforeEnd, duration, "before");
    pushWindow(windows, schedule.lunchStartMin, schedule.lunchStartMin + schedule.lunchMin, duration, "lunch");
    const afterStart = schedule.endMin + schedule.commuteMin;
    if (afterStart <= schedule.latestStartMin) pushWindow(windows, afterStart, latestEnd, duration, "after");
  } else {
    pushWindow(windows, schedule.earliestMin, Math.min(latestEnd, 12 * 60), duration, "before");
    pushWindow(windows, Math.max(schedule.earliestMin, 12 * 60), latestEnd, duration, "after");
    pushWindow(windows, schedule.earliestMin, latestEnd, duration, "open");
  }
  return windows;
}

function pushWindow(windows: WindowOpt[], start: number, end: number, duration: number, label: TrainWindow) {
  if (end - start >= duration) windows.push({ span: { start, end }, label });
}

function clipWindowToNow(window: WindowOpt, nowMin: number, duration: number): WindowOpt | null {
  if (window.span.end <= nowMin) return null;
  const start = Math.max(window.span.start, Math.ceil(nowMin / 15) * 15);
  if (window.span.end - start < duration) return null;
  return { ...window, span: { start, end: window.span.end } };
}

function fitWindow(windows: WindowOpt[], intervals: Interval[], duration: number, preference: TrainWindow): Fit | null {
  const order = ORDER[preference];
  const ranked = [...windows].sort((a, b) => order.indexOf(a.label) - order.indexOf(b.label));
  for (const window of ranked) {
      for (const span of subtract(window.span, intervals)) {
      const slot = snap(span, duration);
      if (!slot) continue;
      const avoided = unique(
        intervals
          .filter((interval) => interval.end > window.span.start && interval.start < window.span.end && (interval.end <= slot.start || interval.start >= slot.end))
          .map((interval) => interval.title),
      ).slice(0, 2);
      return {
        slot,
        how: window.label,
        compromise: preference !== "open" && window.label !== preference,
        avoided,
      };
    }
  }
  return null;
}

function subtract(window: Span, blocks: Span[]): Span[] {
  let free: Span[] = [window];
  for (const block of blocks) {
    free = free.flatMap((span) => {
      if (block.end <= span.start || block.start >= span.end) return [span];
      const parts: Span[] = [];
      if (block.start > span.start) parts.push({ start: span.start, end: Math.min(block.start, span.end) });
      if (block.end < span.end) parts.push({ start: Math.max(block.end, span.start), end: span.end });
      return parts;
    });
  }
  return free.filter((span) => span.end - span.start > 0);
}

function snap(span: Span, duration: number): Span | null {
  if (span.end - span.start < duration) return null;
  const start = Math.ceil(span.start / 15) * 15;
  if (start + duration <= span.end) return { start, end: start + duration };
  if (span.start + duration <= span.end) return { start: span.start, end: span.start + duration };
  return null;
}

function clipHold(hold: Hold, date: Date): Interval[] {
  const start = new Date(hold.start);
  const end = new Date(hold.end);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) return [];
  const dayStart = startOfDay(date);
  const dayEnd = new Date(dayStart.getTime() + DAY_MS);
  const clipStart = Math.max(start.getTime(), dayStart.getTime());
  const clipEnd = Math.min(end.getTime(), dayEnd.getTime());
  if (clipEnd <= clipStart) return [];
  return [{
    start: Math.round((clipStart - dayStart.getTime()) / 60000),
    end: Math.round((clipEnd - dayStart.getTime()) / 60000),
    title: hold.title.trim() || "Busy",
  }];
}

function cleanTitle(title: string): string {
  const trimmed = title.trim();
  return trimmed && trimmed !== "Busy" ? trimmed : "A booked block";
}

function clashPhrase(titles: string[]): string {
  const named = titles.map(cleanTitle).filter((title) => title !== "A booked block");
  if (!titles.length) return "";
  if (!named.length) return " Steers clear of a booked block.";
  if (named.length === 1) return ` Steers clear of ${named[0]}.`;
  return ` Steers clear of ${named[0]} and ${named[1]}.`;
}

function weekIndex(date: Date): number {
  const day = date.getDay();
  return day === 0 ? 6 : day - 1;
}

function overlaps(a: Span, b: Span): boolean {
  return a.end > b.start && a.start < b.end;
}

function earlier(a: number[], b: number[]): boolean {
  const length = Math.max(a.length, b.length);
  for (let index = 0; index < length; index++) {
    if ((a[index] ?? 0) !== (b[index] ?? 0)) return (a[index] ?? 0) < (b[index] ?? 0);
  }
  return false;
}

function unique(values: string[]): string[] {
  return [...new Set(values.filter(Boolean))];
}

function combinations<T>(items: T[], count: number): T[][] {
  const out: T[][] = [];
  const walk = (start: number, acc: T[]) => {
    if (acc.length === count) {
      out.push([...acc]);
      return;
    }
    for (let index = start; index <= items.length - (count - acc.length); index++) {
      acc.push(items[index]!);
      walk(index + 1, acc);
      acc.pop();
    }
  };
  walk(0, []);
  return out;
}

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
