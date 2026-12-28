import { findLines, lean, type Line } from "./lines.ts";
import { closeUps, cut, looksDark, prepare, readScale, turn, type Pixels, type Region } from "./prepare.ts";
import { readSummary, type Summary, type Word } from "./summary.ts";

/** Reads one line of text. The rest of the steps are here, so they run the same in a browser and in a test. */
export type LineReader = (pixels: Pixels) => Promise<string>;

/** Below this the photo is close enough to level that turning it only softens the print. */
const LEVEL = 0.6;

export async function readPhoto(photo: Pixels, reader: LineReader, now: Date): Promise<Summary> {
  let source = photo;
  let found = scan(source);
  const tilt = lean(found.lines);
  if (Math.abs(tilt) > LEVEL) {
    source = turn(photo, -tilt);
    found = scan(source);
  }
  const words: Word[] = [];
  for (const line of found.lines) {
    const h = line.height;
    const box = { x0: line.x0 - h * 0.5, y0: line.y0 - h * 0.35, x1: line.x1 + h * 0.5, y1: line.y1 + h * 0.35 };
    // Read from the prepared page, near the size the reader likes best.
    const text = (await reader(cut(found.page, box, Math.min(2.5, 34 / h)))).trim();
    if (!/[a-z0-9]/i.test(text)) continue;
    const s = found.scale;
    words.push({ text, x0: line.x0 / s, y0: line.y0 / s, x1: line.x1 / s, y1: line.y1 / s, height: h / s, bigEnd: line.bigEnd === undefined ? undefined : line.bigEnd / s });
  }
  const dark = looksDark(source);
  const look = async (region: Region, textHeight: number) => {
    const texts: string[] = [];
    for (const copy of closeUps(source, region, textHeight, dark)) texts.push((await reader(copy)).trim());
    return texts;
  };
  return readSummary(words, look, now);
}

function scan(source: Pixels): { page: Pixels; scale: number; lines: Line[] } {
  const scale = readScale(source.width, source.height);
  const small = cut(source, { x0: 0, y0: 0, x1: source.width, y1: source.height }, scale);
  const page = prepare(small, looksDark(small));
  return { page, scale, lines: findLines(page) };
}
