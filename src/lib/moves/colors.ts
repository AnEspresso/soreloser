import type { Tone } from "./rig.ts";

/** Kept close to the app's own colors. The muscle at work is the one warm red in the picture. */
export const COLORS: Record<Tone, string> = {
  skin: "#e7d3bb",
  shirt: "#8f9aa6",
  shorts: "#4d5662",
  shoe: "#cfc7bb",
  hair: "#5a4637",
  eye: "#2b211b",
  gear: "#c4a882",
  plate: "#8a7455",
  fixed: "#574d43",
  band: "#5b8fe0",
  cable: "#b3aa9e",
  work: "#e0653f",
  floor: "#312b25",
};
export const BACKDROP = "#241f1b";

const parse = (color: string) => [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16));

/** Parts further away sink a little toward the backdrop. */
export function paint(tone: Tone, dim: number): string {
  const back = parse(BACKDROP);
  const amount = Math.min(1, dim) * 0.42;
  return `rgb(${parse(COLORS[tone]).map((value, index) => Math.round(value + (back[index]! - value) * amount)).join(",")})`;
}
