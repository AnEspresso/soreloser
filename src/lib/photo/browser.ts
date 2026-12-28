import { readPhoto } from "./read.ts";
import type { Pixels } from "./prepare.ts";
import type { Summary } from "./summary.ts";

/** Bigger than this adds time and memory on a phone without making the print clearer. */
const LONGEST = 3200;

async function decode(file: Blob): Promise<{ source: CanvasImageSource; width: number; height: number; done: () => void }> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, done: () => bitmap.close() };
  } catch {
    // Older Safari can show a photo it won't hand over as a bitmap.
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.src = url;
    await image.decode();
    return { source: image, width: image.naturalWidth, height: image.naturalHeight, done: () => URL.revokeObjectURL(url) };
  }
}

async function pixelsOf(file: Blob): Promise<Pixels> {
  const { source, width, height, done } = await decode(file);
  const scale = Math.min(1, LONGEST / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("No canvas");
  context.imageSmoothingQuality = "high";
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  done();
  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  canvas.width = canvas.height = 0;
  return image;
}

function toCanvas(pixels: Pixels): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = pixels.width;
  canvas.height = pixels.height;
  canvas.getContext("2d")!.putImageData(new ImageData(pixels.data as Uint8ClampedArray<ArrayBuffer>, pixels.width, pixels.height), 0, 0);
  return canvas;
}

/** Reads photos on this device, one after another. Nothing is uploaded and nothing is kept. */
export async function readPhotos(files: File[], now: Date): Promise<Summary[]> {
  const { createWorker, PSM } = await import("tesseract.js");
  // Beside the page, wherever the page is: at the root of a site or under a path such as /soreloser/.
  const here = (name: string) => new URL(`ocr/${name}`, document.baseURI).href;
  const worker = await createWorker("eng", 1, {
    workerPath: here("worker.min.js"),
    corePath: here("tesseract-core-simd-lstm.wasm.js"),
    langPath: here("").replace(/\/$/, ""),
    workerBlobURL: false,
  });
  try {
    await worker.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE });
    const out: Summary[] = [];
    for (const file of files) {
      const pixels = await pixelsOf(file);
      out.push(await readPhoto(pixels, async (line) => (await worker.recognize(toCanvas(line))).data.text, now));
    }
    return out;
  } finally {
    await worker.terminate();
  }
}
