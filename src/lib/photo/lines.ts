import type { Pixels, Region } from "./prepare.ts";

/**
 * Finds the lines of text on a prepared page (dark letters on white) by joining neighboring letter shapes.
 * The text reader has its own page mode, but on screens like Peloton's it skips short labels that stand
 * alone, "Calories" among them. Finding the lines here and reading them one at a time does not.
 */
export interface Line extends Region {
  /** Typical letter height. */
  height: number;
  /** Where big print ends and a small unit begins, as in "195" and "kj". Only set when there is such a step down. */
  bigEnd?: number;
  /** Degrees off level, positive when it runs downhill to the right. Only on lines long enough to tell. */
  angle?: number;
}

const INK = 165;
const MAX_LINES = 140;

function shapes(page: Pixels): Region[] {
  const { data, width, height } = page;
  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  const out: Region[] = [];
  const tallest = Math.max(width, height) / 8;
  for (let start = 0; start < seen.length; start++) {
    if (seen[start] || data[start * 4]! > INK) continue;
    let size = 0;
    let top = 1;
    stack[0] = start;
    seen[start] = 1;
    const box = { x0: width, y0: height, x1: 0, y1: 0 };
    while (top > 0) {
      const at = stack[--top]!;
      size++;
      const x = at % width;
      const y = (at - x) / width;
      if (x < box.x0) box.x0 = x;
      if (x + 1 > box.x1) box.x1 = x + 1;
      if (y < box.y0) box.y0 = y;
      if (y + 1 > box.y1) box.y1 = y + 1;
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const next = ny * width + nx;
          if (seen[next] || data[next * 4]! > INK) continue;
          seen[next] = 1;
          stack[top++] = next;
        }
      }
    }
    const w = box.x1 - box.x0;
    const h = box.y1 - box.y0;
    // Too small is noise, too big is a picture or a panel edge, and a long flat shape is a rule.
    if (h >= 7 && h <= tallest && size >= 12 && w <= h * 14 && w >= h * 0.08) out.push(box);
  }
  return out;
}

export function findLines(page: Pixels): Line[] {
  const letters = shapes(page).sort((a, b) => a.x0 - b.x0);
  const taken = new Uint8Array(letters.length);
  const lines: { line: Line; letters: number }[] = [];
  for (let i = 0; i < letters.length; i++) {
    if (taken[i]) continue;
    taken[i] = 1;
    const run = [letters[i]!];
    let last = letters[i]!;
    let from = i + 1;
    for (;;) {
      const h = Math.max(...run.slice(-4).map((item) => item.y1 - item.y0));
      let best = -1;
      for (let j = from; j < letters.length; j++) {
        const next = letters[j]!;
        const gap = next.x0 - last.x1;
        if (gap > h * 1.15) break;
        if (taken[j]) continue;
        const nh = next.y1 - next.y0;
        const overlap = Math.min(last.y1, next.y1) - Math.max(last.y0, next.y0);
        if (overlap > 0.4 * Math.min(h, nh) && nh < h * 2.4 && nh > h * 0.3) {
          best = j;
          break;
        }
      }
      if (best < 0) break;
      taken[best] = 1;
      last = letters[best]!;
      run.push(last);
      from = i + 1;
    }
    const heights = run.map((item) => item.y1 - item.y0).sort((a, b) => a - b);
    const height = heights[Math.floor(heights.length * 0.7)]!;
    const line: Line = {
      x0: Math.min(...run.map((item) => item.x0)),
      y0: Math.min(...run.map((item) => item.y0)),
      x1: Math.max(...run.map((item) => item.x1)),
      y1: Math.max(...run.map((item) => item.y1)),
      height,
    };
    const step = stepDown(run);
    if (step !== undefined) line.bigEnd = step;
    if (run.length >= 8) line.angle = slope(run);
    lines.push({ line, letters: run.length });
  }
  return lines
    .filter((item) => item.line.x1 - item.line.x0 > item.line.height * 0.5)
    .sort((a, b) => Number(b.letters > 1) - Number(a.letters > 1) || b.line.height - a.line.height)
    .slice(0, MAX_LINES)
    .map((item) => item.line)
    .sort((a, b) => a.y0 - b.y0);
}

function stepDown(run: Region[]): number | undefined {
  const tall = Math.max(...run.slice(0, 3).map((item) => item.y1 - item.y0));
  for (let i = 1; i < run.length; i++) {
    if (run.slice(i).every((item) => item.y1 - item.y0 < tall * 0.82) && run[i - 1]!.y1 - run[i - 1]!.y0 > tall * 0.88) {
      return (run[i - 1]!.x1 + run[i]!.x0) / 2;
    }
  }
  return undefined;
}

/** Best straight line through the middles of the letters. */
function slope(run: Region[]): number {
  const xs = run.map((item) => (item.x0 + item.x1) / 2);
  const ys = run.map((item) => (item.y0 + item.y1) / 2);
  const mx = xs.reduce((sum, value) => sum + value, 0) / xs.length;
  const my = ys.reduce((sum, value) => sum + value, 0) / ys.length;
  let top = 0;
  let bottom = 0;
  for (let i = 0; i < xs.length; i++) {
    top += (xs[i]! - mx) * (ys[i]! - my);
    bottom += (xs[i]! - mx) ** 2;
  }
  return bottom > 0 ? (Math.atan2(top, bottom) * 180) / Math.PI : 0;
}

/** How far the whole page leans, from its longer lines. */
export function lean(lines: Line[]): number {
  const known = lines.filter((line) => line.angle !== undefined && Math.abs(line.angle) < 15).sort((a, b) => a.angle! - b.angle!);
  if (known.length < 2) return 0;
  const half = known.reduce((sum, line) => sum + (line.x1 - line.x0), 0) / 2;
  let seen = 0;
  for (const line of known) {
    seen += line.x1 - line.x0;
    if (seen >= half) return line.angle!;
  }
  return 0;
}
