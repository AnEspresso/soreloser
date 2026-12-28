import { useEffect, useMemo, useRef } from "react";
import type { Muscle } from "@/lib/fitness/types";
import { BACKDROP, paint } from "@/lib/moves/colors";
import { MOVES } from "@/lib/moves/moves";
import { boxesOf, drawFrame, ease, floorOf, namesOf, STEPS, viewsOf, type Box, type Flat, type Move, type View } from "@/lib/moves/rig";
import { cn } from "@/lib/utils";

/** One way, a beat, the other way, a beat. Then again, for as long as the picture is on screen. */
const THERE = 1_400;
const BEAT = 400;
const ROUND = 2 * (THERE + BEAT);
const FRAME_MS = 1_000 / 30;

interface Moment {
  step: number;
  glow: number;
}

function momentAt(time: number): Moment {
  const at = time % ROUND;
  const back = at >= THERE + BEAT;
  const way = Math.min(1, (back ? at - THERE - BEAT : at) / THERE);
  const step = Math.round((back ? 1 - way : way) * STEPS);
  // The working muscle breathes a little, which also keeps a held position alive.
  return { step, glow: 0.8 + 0.2 * Math.sin((at / ROUND) * 2 * Math.PI) };
}

interface Ink {
  path: Path2D;
  color: string;
  alpha: number;
  line?: number;
  edge?: number;
  work?: boolean;
}

const trace = (points: Flat[], close: boolean) => {
  const path = new Path2D();
  points.forEach(([x, y], index) => (index ? path.lineTo(x, y) : path.moveTo(x, y)));
  if (close) path.closePath();
  return path;
};

/** The strokes of one frame, kept after the first round so the phone only has to paint. */
function inkFor(move: Move, view: View, works: readonly Muscle[], t: number): Ink[] {
  const ink: Ink[] = [{ path: trace(floorOf(move, view), true), color: paint("floor", 0), alpha: 1 }];
  for (const { outline, shapes } of drawFrame(move, view, t, works)) {
    const drawn = shapes.map((shape): Ink => ({
      path: trace(shape.pts, !shape.w),
      color: paint(shape.tone, shape.dim),
      alpha: shape.alpha,
      ...(shape.w ? { line: shape.w } : {}),
      ...(shape.tone === "work" ? { work: true } : {}),
    }));
    if (outline) for (const one of drawn) if (one.alpha === 1 || one.work) ink.push({ path: one.path, color: BACKDROP, alpha: 1, edge: (one.line ?? 0) + 1.6 });
    ink.push(...drawn);
  }
  return ink;
}

function paintOn(canvas: HTMLCanvasElement, ink: Ink[], [x, y, width]: Box, glow: number) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const scale = canvas.width / width;
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.setTransform(scale, 0, 0, scale, -x * scale, -y * scale);
  context.lineJoin = "round";
  context.lineCap = "round";
  for (const { path, color, alpha, line, edge, work } of ink) {
    context.globalAlpha = work ? alpha * glow : alpha;
    if (edge || line) {
      context.strokeStyle = color;
      context.lineWidth = edge ?? line!;
      context.stroke(path);
    } else {
      context.fillStyle = color;
      context.fill(path);
    }
  }
  context.globalAlpha = 1;
}

/** The move from two sides, going round and round. It rests only while it is off the screen. */
export default function MoveFigure({ id, name, works, className }: { id: string; name: string; works: readonly Muscle[]; className?: string }) {
  const refs = [useRef<HTMLCanvasElement>(null), useRef<HTMLCanvasElement>(null)] as const;
  const box = useRef<HTMLDivElement>(null);
  const move = MOVES[id];
  const names = useMemo(() => (move ? namesOf(move) : null), [move]);

  useEffect(() => {
    const canvases = refs.map((ref) => ref.current);
    if (!move || !box.current || !canvases[0]?.getContext("2d") || !canvases[1]) return;
    const views = viewsOf(move);
    const boxes = boxesOf(move, views);
    const kept: Ink[][][] = [[], []];
    // Two halves of the same rep, side by side, for anyone who has asked their phone for less motion.
    const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    let shown = "";
    let asked = 0;
    let last = 0;
    const started = performance.now();

    const show = ({ step, glow }: Moment) => {
      const key = `${step} ${Math.round(glow * 40)} ${canvases[0]!.clientWidth}`;
      if (key === shown) return;
      shown = key;
      canvases.forEach((canvas, side) => {
        const pixels = Math.round(canvas!.clientWidth * Math.min(3, window.devicePixelRatio || 1));
        if (canvas!.width !== pixels) canvas!.width = canvas!.height = pixels;
        const ink = (kept[side]![step] ??= inkFor(move, views[side]!, works, ease(step)));
        paintOn(canvas!, ink, boxes[side]!, glow);
      });
    };
    const tick = (now: number) => {
      asked = requestAnimationFrame(tick);
      if (now - last < FRAME_MS - 4) return;
      last = now;
      show(momentAt(now - started));
    };
    if (still) {
      show({ step: STEPS, glow: 1 });
      return;
    }
    show(momentAt(0));
    const watcher = new IntersectionObserver(([entry]) => {
      cancelAnimationFrame(asked);
      if (entry?.isIntersecting) asked = requestAnimationFrame(tick);
    });
    watcher.observe(box.current);
    return () => {
      watcher.disconnect();
      cancelAnimationFrame(asked);
    };
    // The refs never change, and the same exercise always brings the same muscles.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [move, id]);

  if (!move || !names) return null;
  return (
    <div ref={box} role="img" aria-label={`How to do ${name}, from two sides`} className={cn("grid grid-cols-2 overflow-hidden rounded-2xl bg-elevated shadow-ring", className)}>
      {names.map((label, index) => (
        <div key={label} className={index ? "border-l border-line" : undefined}>
          <canvas ref={refs[index]} className="block aspect-square w-full" />
          <p className="pb-2 text-center text-xs text-faint">{label}</p>
        </div>
      ))}
    </div>
  );
}
