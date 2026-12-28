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

/** Long enough to fetch the reader's files on a slow connection. */
const STALLED = 60_000;

const STAGES: Record<string, string> = {
  "loading tesseract core": "loading its files",
  "initializing tesseract": "starting up",
  "loading language traineddata": "loading its word list",
  "initializing api": "starting up",
  "recognizing text": "reading",
};

/** Says what the reader was doing when it stopped, in words that fit on screen. */
export class ReaderStopped extends Error {
  readonly stage: string;
  constructor(stage: string, cause?: unknown) {
    super(`The photo reader stopped while ${stage}.`, { cause });
    this.stage = stage;
  }
}

/**
 * Reads photos on this device, one after another. Nothing is uploaded and nothing is kept.
 *
 * tesseract.js says nothing when its core or its word list fails to load, and its promise then never settles.
 * So everything here races against a clock that each sign of life winds back up.
 */
export async function readPhotos(files: File[], now: Date): Promise<Summary[]> {
  let stage = "loading its files";
  let clock = 0;
  let stop: (reason: ReaderStopped) => void = () => {};
  const stopped = new Promise<never>((_, reject) => {
    stop = reject;
  });
  stopped.catch(() => {});
  const alive = () => {
    window.clearTimeout(clock);
    clock = window.setTimeout(() => stop(new ReaderStopped(stage)), STALLED);
  };
  const inTime = <Value>(work: Promise<Value>) => Promise.race([work, stopped]);

  alive();
  let worker: Awaited<ReturnType<typeof import("tesseract.js").createWorker>> | undefined;
  try {
    const { createWorker, PSM } = await inTime(import("tesseract.js"));
    // Beside the page, wherever the page is: at the root of a site or under a path such as /soreloser/.
    const here = (name: string) => new URL(`ocr/${name}`, document.baseURI).href;
    worker = await inTime(
      createWorker("eng", 1, {
        workerPath: here("worker.min.js"),
        corePath: here("tesseract-core-simd-lstm.wasm.js"),
        langPath: here("").replace(/\/$/, ""),
        workerBlobURL: false,
        // The browser's own cache is enough. A second copy would take storage the log could need.
        cacheMethod: "none",
        logger: ({ status }) => {
          stage = STAGES[status] ?? stage;
          alive();
        },
        errorHandler: (cause) => stop(new ReaderStopped(stage, cause)),
      }),
    );
    const ready = worker;
    await inTime(ready.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_LINE }));
    const out: Summary[] = [];
    for (const file of files) {
      const pixels = await inTime(pixelsOf(file));
      out.push(await readPhoto(pixels, async (line) => (await inTime(ready.recognize(toCanvas(line)))).data.text, now));
    }
    return out;
  } finally {
    window.clearTimeout(clock);
    void worker?.terminate();
  }
}
