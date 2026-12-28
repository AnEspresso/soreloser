/**
 * Gets a photo of a screen ready for text reading: dark letters on a light, even background.
 * Works on raw pixels so the same code runs in the browser and in the tests.
 */
export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

/** Longest side to read at. Small print needs pixels, but more than this only slows a phone down. */
export const READ_SIZE = 2400;

const GAIN = 5;

export function readScale(width: number, height: number): number {
  const long = Math.max(width, height);
  if (long > READ_SIZE) return READ_SIZE / long;
  // Small pictures read much better blown up, up to double.
  return Math.min(2, READ_SIZE / long);
}

/**
 * Compares each pixel with the average around it, which removes glare and the glow of a dark theme.
 * Photos of screens also carry fine stripes, so it smooths first and ignores ripples too small to be ink.
 * `flip` picks light-on-dark (true) or dark-on-light (false) letters.
 */
export function prepare(source: Pixels, flip: boolean): Pixels {
  const { data, width, height } = source;
  const size = width * height;
  let gray = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const value = 0.299 * data[i * 4]! + 0.587 * data[i * 4 + 1]! + 0.114 * data[i * 4 + 2]!;
    gray[i] = flip ? 255 - value : value;
  }
  gray = boxMean(gray, width, height, 1);
  const radius = Math.max(12, Math.round(Math.max(width, height) / 60));
  const mean = boxMean(gray, width, height, radius);
  let spread = 0;
  for (let i = 0; i < size; i += 7) spread += Math.min(20, Math.abs(gray[i]! - mean[i]!));
  const ripple = (spread / (size / 7)) * 0.7;
  const out = new Uint8ClampedArray(size * 4);
  for (let i = 0; i < size; i++) {
    // Below the local average is ink. The gain stretches faint gray print to black.
    const value = Math.max(0, Math.min(255, 255 - (mean[i]! - gray[i]! - ripple) * GAIN));
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = value;
    out[i * 4 + 3] = 255;
  }
  return { data: out, width, height };
}

/** True when most of the picture is dark, so the letters are likely light. */
export function looksDark(source: Pixels): boolean {
  const { data } = source;
  let dark = 0;
  let seen = 0;
  for (let i = 0; i < data.length; i += 4 * 37) {
    if (0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]! < 118) dark++;
    seen++;
  }
  return dark > seen / 2;
}

function boxMean(gray: Float32Array, width: number, height: number, radius: number): Float32Array<ArrayBuffer> {
  const sums = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let row = 0;
    for (let x = 0; x < width; x++) {
      row += gray[y * width + x]!;
      sums[(y + 1) * (width + 1) + x + 1] = sums[y * (width + 1) + x + 1]! + row;
    }
  }
  const out = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const top = Math.max(0, y - radius);
    const bottom = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const left = Math.max(0, x - radius);
      const right = Math.min(width, x + radius + 1);
      const total =
        sums[bottom * (width + 1) + right]! - sums[top * (width + 1) + right]! - sums[bottom * (width + 1) + left]! + sums[top * (width + 1) + left]!;
      out[y * width + x] = total / ((bottom - top) * (right - left));
    }
  }
  return out;
}

export interface Region {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/** Cuts out part of a picture and resizes it. */
export function cut(source: Pixels, region: Region, scale: number): Pixels {
  const x0 = Math.max(0, Math.floor(region.x0));
  const y0 = Math.max(0, Math.floor(region.y0));
  const x1 = Math.min(source.width, Math.ceil(region.x1));
  const y1 = Math.min(source.height, Math.ceil(region.y1));
  const width = Math.max(1, Math.round((x1 - x0) * scale));
  const height = Math.max(1, Math.round((y1 - y0) * scale));
  const out = new Uint8ClampedArray(width * height * 4);
  if (scale < 1) return shrink(source, { x0, y0, x1, y1 }, width, height, out);
  const maxX = Math.max(x0, x1 - 1);
  const maxY = Math.max(y0, y1 - 1);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(maxY, Math.max(y0, y0 + (y + 0.5) / scale - 0.5));
    const top = Math.floor(sy);
    const bottom = Math.min(maxY, top + 1);
    const fy = sy - top;
    for (let x = 0; x < width; x++) {
      const sx = Math.min(maxX, Math.max(x0, x0 + (x + 0.5) / scale - 0.5));
      const left = Math.floor(sx);
      const right = Math.min(maxX, left + 1);
      const fx = sx - left;
      const target = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        const a = source.data[(top * source.width + left) * 4 + channel]!;
        const b = source.data[(top * source.width + right) * 4 + channel]!;
        const c = source.data[(bottom * source.width + left) * 4 + channel]!;
        const d = source.data[(bottom * source.width + right) * 4 + channel]!;
        out[target + channel] = (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
      }
      out[target + 3] = 255;
    }
  }
  return { data: out, width, height };
}

/** Turns a picture level. Degrees clockwise; same size out, edges filled from the nearest pixel. */
export function turn(source: Pixels, degrees: number): Pixels {
  const { width, height, data } = source;
  const angle = (degrees * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const out = new Uint8ClampedArray(width * height * 4);
  const cx = width / 2;
  const cy = height / 2;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sx = Math.max(0, Math.min(width - 1.001, cos * (x - cx) + sin * (y - cy) + cx));
      const sy = Math.max(0, Math.min(height - 1.001, -sin * (x - cx) + cos * (y - cy) + cy));
      const left = Math.floor(sx);
      const top = Math.floor(sy);
      const fx = sx - left;
      const fy = sy - top;
      const a = (top * width + left) * 4;
      const c = a + width * 4;
      const target = (y * width + x) * 4;
      for (let channel = 0; channel < 3; channel++) {
        out[target + channel] =
          (data[a + channel]! * (1 - fx) + data[a + 4 + channel]! * fx) * (1 - fy) +
          (data[c + channel]! * (1 - fx) + data[c + 4 + channel]! * fx) * fy;
      }
      out[target + 3] = 255;
    }
  }
  return { data: out, width, height };
}

/** Averages every pixel that lands in the new one. Skipping pixels would turn screen stripes into bands. */
function shrink(source: Pixels, box: Region, width: number, height: number, out: Uint8ClampedArray): Pixels {
  const stepX = (box.x1 - box.x0) / width;
  const stepY = (box.y1 - box.y0) / height;
  for (let y = 0; y < height; y++) {
    const top = Math.floor(box.y0 + y * stepY);
    const bottom = Math.min(box.y1, Math.max(top + 1, Math.ceil(box.y0 + (y + 1) * stepY)));
    for (let x = 0; x < width; x++) {
      const left = Math.floor(box.x0 + x * stepX);
      const right = Math.min(box.x1, Math.max(left + 1, Math.ceil(box.x0 + (x + 1) * stepX)));
      let r = 0;
      let g = 0;
      let b = 0;
      for (let sy = top; sy < bottom; sy++) {
        for (let sx = left; sx < right; sx++) {
          const at = (sy * source.width + sx) * 4;
          r += source.data[at]!;
          g += source.data[at + 1]!;
          b += source.data[at + 2]!;
        }
      }
      const count = (bottom - top) * (right - left);
      const target = (y * width + x) * 4;
      out[target] = r / count;
      out[target + 1] = g / count;
      out[target + 2] = b / count;
      out[target + 3] = 255;
    }
  }
  return { data: out, width, height };
}

/**
 * Three differently treated copies of one small area. Reading all three and comparing is what
 * stops a smudged 45 from turning into a confident 5.
 */
export function closeUps(source: Pixels, region: Region, textHeight: number, flip: boolean): Pixels[] {
  const height = Math.max(6, textHeight);
  return [
    prepare(cut(source, region, 36 / height), flip),
    prepare(cut(source, region, 54 / height), flip),
    stretch(cut(source, region, 44 / height), flip),
  ];
}

/** Plain contrast stretch, with no local averaging. */
export function stretch(source: Pixels, flip: boolean): Pixels {
  const size = source.width * source.height;
  const gray = new Float32Array(size);
  for (let i = 0; i < size; i++) {
    const value = 0.299 * source.data[i * 4]! + 0.587 * source.data[i * 4 + 1]! + 0.114 * source.data[i * 4 + 2]!;
    gray[i] = flip ? 255 - value : value;
  }
  const sorted = Float32Array.from(gray).sort();
  const low = sorted[Math.floor(size * 0.02)]!;
  const high = Math.max(low + 1, sorted[Math.floor(size * 0.8)]!);
  const out = new Uint8ClampedArray(size * 4);
  for (let i = 0; i < size; i++) {
    out[i * 4] = out[i * 4 + 1] = out[i * 4 + 2] = ((gray[i]! - low) / (high - low)) * 255;
    out[i * 4 + 3] = 255;
  }
  return { data: out, width: source.width, height: source.height };
}
