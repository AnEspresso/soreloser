import type { BodyPart, ClassType, MuscleShare } from "../fitness/cardio.ts";
import type { Muscle } from "../fitness/types.ts";
import type { Region } from "./prepare.ts";

/**
 * Turns the words found on a photo of a Peloton screen into a workout. Two rules run through all of it:
 * a value needs its own label (or a class title), and two of three close-up reads must agree on it.
 * Anything short of that stays blank for the person to type.
 *
 * Known screens: the workout Overview on Bike, Tread and Row (2023 and 2026 looks), and Body activity
 * in the phone app. Others can still work, since values are found by label and not by position.
 */
export interface Word extends Region {
  /** One run of text, such as a label, a number or a whole class title. */
  text: string;
  /** Letter height. */
  height: number;
  /** Where a big number ends and its small unit begins, when there is a clear step down in size. */
  bigEnd?: number;
}

export type Look = (region: Region, textHeight: number) => Promise<string[]>;

export type SummaryField = "type" | "minutes" | "calories" | "distanceMi" | "outputKj" | "at" | "body";

export interface Summary {
  type?: ClassType;
  bodyPart?: BodyPart;
  title?: string;
  minutes?: number;
  calories?: number;
  distanceMi?: number;
  outputKj?: number;
  /** Local start time as YYYY-MM-DDTHH:mm. */
  at?: string;
  body?: MuscleShare;
  /** Percent Peloton lists as other muscles, or as muscles this app doesn't train. Never spread out. */
  otherMuscles?: number;
  /** Plain-language notes on what could not be read. */
  notes: string[];
}

interface Segment extends Region {
  text: string;
  words: Word[];
  height: number;
}

const CLASS_WORD =
  "ride|run|runs|walk|walks|row|hike|bootcamp|boot camp|strength|yoga|flow|pilates|barre|stretch|stretching|meditation|cardio|hiit|shadowboxing|kickboxing|core|reruns";
const TITLE = new RegExp(`(\\d{1,3})\\s*min(?:ute)?s?\\b\\s+(.{0,60}?\\b(?:${CLASS_WORD})\\b(?:\\s+(?:bootcamp|strength|stretch))?)`, "i");
const WORKOUT = /\b(cycling|bike bootcamp|tread bootcamp|row bootcamp|bootcamp|running|walking|rowing|strength|yoga|pilates|barre|stretching|meditation|cardio)\s+workout\b/i;
const CLOCK = /\b\d{1,2}[:.]?\d{2}\s*[ap]m\b/i;

const LABELS = {
  calories: /^(?:active |total )?calories(?: burned)?$/i,
  distanceMi: /^(?:total )?distance$/i,
  outputKj: /^total output$/i,
  duration: /^(?:workout )?duration$|^elapsed time$|^workout time$/i,
} as const;

const MUSCLE_NAMES: [RegExp, Muscle | "other"][] = [
  [/^hamstrings?$/i, "hamstrings"],
  [/^quad(?:s|riceps)$/i, "quads"],
  [/^glutes?$/i, "glutes"],
  [/^(?:calf|calves)$/i, "calves"],
  [/^(?:core|abs|obliques|abdominals)$/i, "core"],
  [/^(?:chest|pecs)$/i, "chest"],
  [/^(?:back|lats?|upper back|mid(?:dle)? back|lower back)$/i, "back"],
  [/^shoulders?$/i, "shoulders"],
  [/^biceps?$/i, "biceps"],
  [/^triceps?$/i, "triceps"],
  [/^trap(?:s|ezius)$/i, "traps"],
  [/^(?:other muscles?|other|hip flexors?|hips|adductors?|abductors?|forearms?|neck|shins?|inner thighs?)$/i, "other"],
];

function union(words: Region[]): Region {
  return {
    x0: Math.min(...words.map((word) => word.x0)),
    y0: Math.min(...words.map((word) => word.y0)),
    x1: Math.max(...words.map((word) => word.x1)),
    y1: Math.max(...words.map((word) => word.y1)),
  };
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

/** Joins neighboring words into short runs of text, such as a label or a class title. Tolerates a tilted photo. */
export function segments(words: Word[]): Segment[] {
  const left = words.filter((word) => word.text.trim() && word.y1 > word.y0).sort((a, b) => a.x0 - b.x0);
  const used = new Set<Word>();
  const out: Segment[] = [];
  for (const start of left) {
    if (used.has(start)) continue;
    used.add(start);
    const run = [start];
    let last = start;
    for (;;) {
      const height = last.height;
      const next = left
        .filter((word) => {
          if (used.has(word)) return false;
          const h = word.height;
          const gap = word.x0 - last.x1;
          const overlap = Math.min(last.y1, word.y1) - Math.max(last.y0, word.y0);
          return gap > -0.3 * height && gap < 1.1 * Math.max(height, h) && overlap > 0.45 * Math.min(height, h) && Math.max(height, h) < 1.6 * Math.min(height, h);
        })
        .sort((a, b) => a.x0 - b.x0)[0];
      if (!next) break;
      used.add(next);
      run.push(next);
      last = next;
    }
    out.push({ ...union(run), text: run.map((word) => word.text).join(" "), words: run, height: median(run.map((word) => word.height)) });
  }
  return out;
}

/** The answer at least two reads agree on, or undefined. */
export function agree<T>(values: (T | undefined)[]): T | undefined {
  const counts = new Map<string, { value: T; count: number }>();
  for (const value of values) {
    if (value === undefined) continue;
    const key = JSON.stringify(value);
    const entry = counts.get(key) ?? { value, count: 0 };
    entry.count += 1;
    counts.set(key, entry);
  }
  const ranked = [...counts.values()].sort((a, b) => b.count - a.count);
  return ranked[0] && ranked[0].count >= 2 ? ranked[0].value : undefined;
}

/** After a digit, a letter O is a zero. */
function zeros(text: string): string {
  let out = text.trim();
  for (let i = 0; i < 3; i++) out = out.replace(/(\d[.,]?)[oOQD](?![a-z]{2})/g, "$10");
  return out;
}

export function parseCalories(text: string): number | undefined {
  const match = /^\D{0,2}(\d{1,3}(?:,\d{3})|\d{1,4})(?!\d|[.:]\d)\s*([a-z]*)/i.exec(zeros(text));
  if (!match) return undefined;
  // The k of kcal can pass for a 4, which turns 183kcal into 1834cal.
  if (/^c/i.test(match[2]!) && match[1]!.endsWith("4") && !/\s/.test(match[0]!.trim())) return undefined;
  const value = Number(match[1]!.replace(",", ""));
  return value >= 1 && value <= 3000 ? value : undefined;
}

/** A number with nothing after it. */
export function parseWhole(text: string): number | undefined {
  const match = /^[^\da-z]{0,2}(\d{1,3}(?:,\d{3})|\d{1,4})[^\da-z]{0,2}$/i.exec(zeros(text));
  const value = match ? Number(match[1]!.replace(",", "")) : NaN;
  return value >= 1 && value <= 3000 ? value : undefined;
}

/** Needs its unit, because the kj after the number can pass for a digit. */
export function parseOutput(text: string): number | undefined {
  const match = /^\D{0,2}(\d{1,3}(?:,\d{3})|\d{1,4})\s*k[ji]/i.exec(zeros(text));
  const value = match ? Number(match[1]!.replace(",", "")) : NaN;
  return value >= 1 && value <= 3000 ? value : undefined;
}

/** Needs the point, both decimals and a unit, because a lost point turns 1.91 miles into 191. */
export function parseDistance(text: string): number | undefined {
  const match = /(?<!\d)(\d{1,3}\.\d{2})\s*([a-z]{1,4}\d?)/i.exec(zeros(text));
  if (!match) return undefined;
  const unit = match[2]!.toLowerCase();
  // Small print turns "mi" into ni or wi. Nothing else on the screen starts that way with two decimals.
  const factor = unit.startsWith("k") ? 0.621371 : /^[mnw]+[il1j]/.test(unit) ? 1 : 0;
  const value = Number(match[1]) * factor;
  return value > 0 && value < 150 ? Math.round(value * 100) / 100 : undefined;
}

export function parseMinutes(text: string): number | undefined {
  const clock = /\b(?:(\d{1,2}):)?(\d{1,3}):(\d{2})\b/.exec(text);
  if (clock) {
    const total = Number(clock[1] ?? 0) * 60 + Number(clock[2]) + Number(clock[3]) / 60;
    return Number(clock[3]) < 60 && total >= 0.5 && total <= 300 ? Math.max(1, Math.round(total)) : undefined;
  }
  const plain = /\b(\d{1,3})\s*min/i.exec(text);
  const value = plain ? Number(plain[1]) : NaN;
  return value >= 1 && value <= 300 ? value : undefined;
}

export function parseTitle(text: string): { minutes: number; title: string } | undefined {
  const match = TITLE.exec(text);
  if (!match) return undefined;
  const minutes = Number(match[1]);
  if (minutes < 1 || minutes > 300) return undefined;
  return { minutes, title: `${minutes} min ${match[2]!.replace(/\s+/g, " ").trim()}` };
}

function leadingMinutes(text: string): number | undefined {
  const match = /^\D{0,3}(\d{1,3})\s*min\b/i.exec(text.trim());
  const value = match ? Number(match[1]) : NaN;
  return value >= 1 && value <= 300 ? value : undefined;
}

/** Peloton writes dates month first: 9/11/26 @ 8:52 AM. The @ is often misread, so a few stand-ins pass. */
export function parseStamp(text: string, now: Date): string | undefined {
  const match = /(?<!\d)(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})(?!\d)\s*(?:\(\d{1,2}\)?(?=\s)|[^\s\d:]{1,3})?\s*(?<!\d)(\d{1,2}):(\d{2})\s*([ap])(?:[a-z]\b|$|\W)/i.exec(text);
  if (!match) return undefined;
  const month = Number(match[1]);
  const day = Number(match[2]);
  const year = match[3]!.length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
  const hour12 = Number(match[4]);
  const minute = Number(match[5]);
  if (hour12 < 1 || hour12 > 12 || minute > 59) return undefined;
  const hour = (hour12 % 12) + (match[6]!.toLowerCase() === "p" ? 12 : 0);
  const date = new Date(year, month - 1, day, hour, minute);
  if (date.getMonth() !== month - 1 || date.getDate() !== day) return undefined;
  if (date.getTime() > now.getTime() + 864e5 || year < 2012) return undefined;
  const two = (value: number) => String(value).padStart(2, "0");
  return `${year}-${two(month)}-${two(day)}T${two(hour)}:${two(minute)}`;
}

export function classFrom(text: string): { type: ClassType; bodyPart?: BodyPart } | undefined {
  const t = text.toLowerCase().replace(/boot camp/g, "bootcamp");
  if (/bootcamp/.test(t)) {
    if (/tread|run/.test(t)) return { type: "tread-bootcamp" };
    if (/bike|cycl|ride/.test(t)) return { type: "bike-bootcamp" };
    if (/row/.test(t)) return { type: "row-bootcamp" };
    return undefined;
  }
  if (/meditation/.test(t)) return { type: "meditation" };
  if (/stretch/.test(t)) return { type: "stretching" };
  if (/yoga|\bflow\b/.test(t)) return { type: "yoga" };
  if (/pilates/.test(t)) return { type: "pilates" };
  if (/barre/.test(t)) return { type: "barre" };
  if (/strength|arms & light|\bcore\b/.test(t)) return { type: "strength", bodyPart: partFrom(t) };
  if (/\b(?:ride|cycling)\b/.test(t)) return { type: "cycling" };
  if (/\b(?:walk|walks|walking|hike)\b/.test(t)) return { type: "walking" };
  if (/\b(?:run|runs|running|reruns)\b/.test(t)) return { type: "running" };
  if (/\b(?:row|rowing)\b/.test(t)) return { type: "rowing" };
  if (/cardio|hiit|boxing/.test(t)) return { type: "cardio" };
  return undefined;
}

function partFrom(t: string): BodyPart | undefined {
  if (/full.?body|total body/.test(t)) return "full";
  if (/chest\s*(?:&|and)\s*back/.test(t)) return "chest-back";
  if (/upper/.test(t)) return "upper";
  if (/lower|glutes|legs/.test(t)) return "lower";
  if (/arms|shoulders/.test(t)) return "arms";
  if (/core/.test(t)) return "core";
  return undefined;
}

function pad(region: Region, x: number, y: number): Region {
  return { x0: region.x0 - x, y0: region.y0 - y, x1: region.x1 + x, y1: region.y1 + y };
}

function gapX(a: Region, b: Region): number {
  return Math.max(0, Math.max(a.x0, b.x0) - Math.min(a.x1, b.x1));
}

/** Finds the number that belongs to a label: beside it, under it or over it. Undefined when that is a toss-up. */
function valueRegion(label: Segment, all: Segment[]): { region: Region; height: number; bigEnd?: number } | undefined {
  const h = label.height;
  const numbers = all
    .filter((item) => item !== label)
    .flatMap((item) => item.words)
    .filter((word) => /\d/.test(word.text));
  const middle = (label.y0 + label.y1) / 2;
  const beside = numbers
    .filter((word) => word.x0 > label.x1 && word.y0 < middle && word.y1 > middle)
    .sort((a, b) => a.x0 - b.x0)[0];
  const blocker = beside && all.some((item) => item !== label && item.x0 > label.x1 && item.x1 < beside.x0 && item.y0 < middle && item.y1 > middle && /[a-z]{3}/i.test(item.text));
  const besideSpot = beside && !blocker ? { region: pad(beside, h * 1.2, h * 0.5), height: beside.height, bigEnd: beside.bigEnd } : undefined;
  // Right up against the label is a clear match. Farther along the row only counts when nothing sits above or below.
  if (besideSpot && beside!.x0 - label.x1 < h * 3) return besideSpot;
  const near = (word: Word) => word.x0 < label.x1 + h && word.x1 > label.x0 - h;
  const below = numbers.filter((word) => near(word) && word.y0 >= label.y1 - h * 0.3).sort((a, b) => a.y0 - b.y0)[0];
  const above = numbers.filter((word) => near(word) && word.y1 <= label.y0 + h * 0.3).sort((a, b) => b.y1 - a.y1)[0];
  const under = below ? Math.max(0, below.y0 - label.y1) : Infinity;
  const over = above ? Math.max(0, label.y0 - above.y1) : Infinity;
  const limit = h * 4;
  if (under > limit && over > limit) {
    if (besideSpot) return besideSpot;
    // The first pass can miss the number itself. The spot under a label is worth one close look.
    return { region: { x0: label.x0 - h * 0.6, y0: label.y1 + h * 0.3, x1: Math.max(label.x1, label.x0 + h * 9), y1: label.y1 + h * 3.8 }, height: h * 1.9 };
  }
  if (under <= limit && over <= limit && Math.max(under, over) < Math.min(under, over) * 1.5 + h * 0.4) return undefined;
  const pick = under <= over ? below! : above!;
  const height = pick.height;
  // Units often sit right against the number, so leave room for them.
  return { region: { x0: pick.x0 - height * 0.5, y0: pick.y0 - height * 0.35, x1: pick.x1 + height * 0.7, y1: pick.y1 + height * 0.35 }, height, bigEnd: pick.bigEnd };
}

async function readLabel<T>(
  pattern: RegExp,
  all: Segment[],
  look: Look,
  parse: (text: string) => T | undefined,
  /** For whole numbers: read just the big print, so a small unit can't add a digit. */
  parseBig?: (text: string) => T | undefined,
): Promise<{ found: boolean; value?: T }> {
  const labels = all.filter((item) => pattern.test(item.text.trim()));
  const values: (T | undefined)[] = [];
  for (const label of labels.slice(0, 3)) {
    const spot = valueRegion(label, all);
    if (spot?.bigEnd !== undefined && parseBig) {
      values.push(agree((await look({ ...spot.region, x1: spot.bigEnd }, spot.height)).map(parseBig)));
    } else {
      values.push(spot ? agree((await look(spot.region, spot.height)).map(parse)) : undefined);
    }
  }
  const known = [...new Set(values.filter((value): value is NonNullable<typeof value> => value !== undefined))];
  return { found: labels.length > 0, value: known.length === 1 ? known[0] : undefined };
}

/** The line naming the class. A history list on the same screen has many, so it must sit by the workout's own heading. */
function findHeading(all: Segment[]): { title?: Segment; workout?: Segment; crowded: boolean } {
  const titles = all.filter((item) => TITLE.test(item.text));
  const workout = all.filter((item) => WORKOUT.test(item.text)).sort((a, b) => a.y0 - b.y0)[0];
  if (workout) {
    const h = workout.height;
    // Next to the heading, "45 MIN" alone is enough of a title to be worth a close look.
    const beside = all
      .filter((item) => item !== workout && /\d\s*min\b/i.test(item.text) && Math.abs(item.x0 - workout.x0) < h * 4 && Math.min(Math.abs(item.y0 - workout.y1), Math.abs(workout.y0 - item.y1)) < h * 3)
      .sort((a, b) => Math.abs(a.y0 - workout.y0) - Math.abs(b.y0 - workout.y0))[0];
    return { title: beside ?? (TITLE.test(workout.text) ? workout : undefined), workout, crowded: false };
  }
  const distinct = new Map(titles.map((item) => [item.text.toLowerCase().replace(/[^a-z0-9]/g, ""), item]));
  if (distinct.size === 1) return { title: titles[0], crowded: false };
  return { crowded: distinct.size > 1 };
}

async function readBody(all: Segment[], look: Look, notes: string[]): Promise<{ body?: MuscleShare; other?: number }> {
  const rows: { muscle: Muscle | "other"; label: Segment; percent?: Word }[] = [];
  for (const item of all) {
    // A short row can join its percent, so try the words before the number too.
    const letters = item.words.filter((word) => /[a-z]/i.test(word.text) && !/\d/.test(word.text));
    const name = letters.map((word) => word.text.replace(/[^a-z ]/gi, "").trim()).filter(Boolean).join(" ");
    const match = MUSCLE_NAMES.find(([pattern]) => pattern.test(name));
    if (!match) continue;
    const middle = (item.y0 + item.y1) / 2;
    const percent = all
      .flatMap((other) => other.words)
      .filter((word) => /[\da-z]\s*%/i.test(word.text) && word.x0 > item.x0 && word.y0 < middle && word.y1 > middle)
      .sort((a, b) => a.x0 - b.x0)[0];
    rows.push({ muscle: match[1], label: item, percent });
  }
  const withNumbers = rows.filter((row) => row.percent);
  const heading = all.some((item) => /body activity/i.test(item.text));
  if (!withNumbers.length || (withNumbers.length < 2 && !heading)) return {};
  const body: MuscleShare = {};
  let other = 0;
  let unread = rows.length - withNumbers.length;
  for (const row of withNumbers) {
    const word = row.percent!;
    const h = word.height;
    const value = agree(
      (await look({ x0: word.x0 - h, y0: word.y0 - h * 0.45, x1: word.x1 + h * 0.15, y1: word.y1 + h * 0.45 }, h)).map((text) => {
        const match = /(?<!\d)(\d{1,3})\s*%/.exec(text);
        const percent = match ? Number(match[1]) : NaN;
        return percent >= 1 && percent <= 100 ? percent : undefined;
      }),
    );
    if (value === undefined) unread += 1;
    else if (row.muscle === "other") other += value;
    else body[row.muscle] = (body[row.muscle] ?? 0) + value;
  }
  const total = Object.values(body).reduce((sum, value) => sum + value, 0) + other;
  if (total > 103) {
    notes.push("The muscle percentages added up to more than 100, so they were left out.");
    return {};
  }
  if (!Object.keys(body).length) return {};
  if (unread) notes.push(unread === 1 ? "One muscle row was not clear enough to read." : `${unread} muscle rows were not clear enough to read.`);
  return { body, other: other || undefined };
}

export async function readSummary(words: Word[], look: Look, now: Date): Promise<Summary> {
  const notes: string[] = [];
  const all = segments(words);
  const out: Summary = { notes };

  const heading = findHeading(all);
  if (heading.crowded) notes.push("More than one class is on the photo. Get closer to the one you mean.");
  if (heading.title) {
    const line = heading.title;
    const h = line.height;
    // Start well left of the line: a first digit that got missed is still inside.
    const texts = await look({ x0: line.x0 - h * 3, y0: line.y0 - h * 0.4, x1: Math.max(line.x1 + h, line.x0 + h * 24), y1: line.y1 + h * 0.4 }, h);
    const reads = texts.map(parseTitle);
    // The number can be sharp when the class name isn't, and the heading already says what kind of class it was.
    out.minutes = agree(texts.map((text) => parseTitle(text)?.minutes ?? leadingMinutes(text)));
    const named = reads.find((read) => read && read.minutes === out.minutes);
    const kind = agree(texts.map(classFrom)) ?? classFrom(line.text);
    if (kind) Object.assign(out, kind);
    if (named && out.minutes) out.title = tidyTitle(named.title);
  }
  if (heading.workout) {
    const kind = classFrom(WORKOUT.exec(heading.workout.text)![0]);
    // The heading names the kind of workout outright, so it wins over a word in the class title.
    if (kind && kind.type !== out.type && !/bootcamp/.test(out.type ?? "")) {
      out.type = kind.type;
      out.bodyPart = kind.bodyPart;
    }
  }

  const anchor = heading.workout ?? heading.title;
  const clocks = all.filter((item) => CLOCK.test(item.text) && (!anchor || (gapX(item, anchor) < anchor.height * 6 && Math.abs(item.y0 - anchor.y0) < anchor.height * 5)));
  if (anchor && clocks[0]) {
    const words = clocks[0].words;
    const ampm = words.findIndex((word) => /^[^a-z]*(?:\d{1,2}[:.]?\d{2})?\s*[ap]m\W*$/i.test(word.text));
    const end = words[ampm >= 0 ? ampm : words.length - 1]!;
    const h = clocks[0].height;
    const texts = await look({ x0: end.x1 - h * 16, y0: end.y0 - h * 0.6, x1: end.x1 + h * 0.7, y1: end.y1 + h * 0.6 }, h);
    out.at = agree(texts.map((text) => parseStamp(text, now)));
    if (!out.at) notes.push("The date was not clear enough to read.");
  }

  const calories = await readLabel(LABELS.calories, all, look, parseCalories, parseWhole);
  out.calories = calories.value;
  if (calories.found && calories.value === undefined) notes.push("The calories were not clear enough to read.");
  const distance = await readLabel(LABELS.distanceMi, all, look, parseDistance);
  out.distanceMi = distance.value;
  if (distance.found && distance.value === undefined) notes.push("The distance was not clear enough to read.");
  const output = await readLabel(LABELS.outputKj, all, look, parseOutput, parseWhole);
  out.outputKj = output.value;
  const duration = await readLabel(LABELS.duration, all, look, parseMinutes);
  if (duration.value !== undefined) out.minutes = duration.value;
  if ((heading.title || duration.found) && out.minutes === undefined) notes.push("The minutes were not clear enough to read.");

  // More than 25 a minute is past what people burn or put out, so a number like that was misread.
  if (out.minutes && out.calories && out.calories > out.minutes * 25) {
    out.calories = undefined;
    notes.push("The calories were not clear enough to read.");
  }
  if (out.minutes && out.outputKj && out.outputKj > out.minutes * 25) out.outputKj = undefined;

  const muscles = await readBody(all, look, notes);
  out.body = muscles.body;
  out.otherMuscles = muscles.other;
  return out;
}

function tidyTitle(title: string): string {
  // Older Bike screens shout the class name.
  if (title !== title.toUpperCase().replace(" MIN ", " min ")) return title;
  return title.toLowerCase().replace(/\b[a-z]/g, (letter) => letter.toUpperCase()).replace(" Min ", " min ");
}

const MERGED = ["type", "bodyPart", "title", "minutes", "calories", "distanceMi", "outputKj", "at"] as const;
const MERGED_NAME: Partial<Record<(typeof MERGED)[number], string>> = {
  type: "class type",
  minutes: "minutes",
  calories: "calories",
  distanceMi: "distance",
  outputKj: "output",
  at: "date",
};

/** Puts several photos of one workout together. Where two disagree, the value goes back to blank. */
export function mergeSummaries(list: Summary[]): Summary {
  const out: Summary = { notes: [...new Set(list.flatMap((item) => item.notes))] };
  for (const key of MERGED) {
    const values = [...new Set(list.map((item) => item[key]).filter((value) => value !== undefined))];
    if (values.length === 1) Object.assign(out, { [key]: values[0] });
    else if (values.length > 1 && MERGED_NAME[key]) out.notes.push(`Two photos show a different ${MERGED_NAME[key]}, so it was left blank.`);
  }
  const bodies = list.filter((item) => item.body);
  if (bodies.length) {
    const body: MuscleShare = {};
    let clash = false;
    for (const item of bodies) {
      for (const [muscle, share] of Object.entries(item.body!) as [Muscle, number][]) {
        if (body[muscle] !== undefined && body[muscle] !== share) clash = true;
        body[muscle] = share;
      }
    }
    const total = Object.values(body).reduce((sum, value) => sum + value, 0);
    if (clash || total > 103) out.notes.push("Two photos show different muscle percentages, so they were left out.");
    else out.body = body;
    out.otherMuscles = clash ? undefined : bodies.find((item) => item.otherMuscles)?.otherMuscles;
  }
  // A row cut off on one photo doesn't matter when another photo has it.
  if (out.notes.length) {
    const gone: [RegExp, unknown][] = [
      [/^The calories/, out.calories],
      [/^The minutes/, out.minutes],
      [/^The date/, out.at],
      [/^The distance/, out.distanceMi],
    ];
    out.notes = out.notes.filter((note) => !gone.some(([pattern, value]) => value !== undefined && pattern.test(note)));
  }
  return out;
}

export function isEmpty(summary: Summary): boolean {
  return !summary.type && !summary.minutes && !summary.calories && !summary.at && !summary.body && !summary.distanceMi && !summary.outputKj;
}
