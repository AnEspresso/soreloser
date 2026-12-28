import { useMemo, useState, type SVGProps } from "react";
import { MOVES } from "@/lib/moves/moves";
import { drawMove, FRAMES, viewBox, type Move, type Point, type Shape } from "@/lib/moves/rig";
import { cn } from "@/lib/utils";

const TONE: Record<Shape["tone"], string> = {
  near: "var(--color-fg)",
  far: "var(--color-faint)",
  gear: "var(--color-warn)",
  fixed: "var(--color-line-strong)",
  band: "var(--color-good)",
  cable: "var(--color-muted)",
  face: "var(--color-elevated)",
};

/** Down, a beat, back up, a beat. */
const ORDER = [...Array.from({ length: FRAMES }, (_, index) => index), ...Array.from({ length: FRAMES }, (_, index) => FRAMES - 1 - index)];
const TIMES = ORDER.map((_, index) => (index < FRAMES ? (index / (FRAMES - 1)) * 0.4 : 0.55 + ((index - FRAMES) / (FRAMES - 1)) * 0.35).toFixed(3)).join(";") + ";1";
const LOOPS = 3;

const round = (value: number) => Math.round(value * 10) / 10;
const text = (points: Point[]) => points.map(([x, y]) => `${round(x)},${round(y)}`).join(" ");

function Moving({ name, shape, read }: { name: string; shape: Shape; read: (points: Point[]) => string }) {
  const values = ORDER.map((frame) => read(shape.frames[frame]!));
  if (values.every((value) => value === values[0])) return null;
  return <animate attributeName={name} values={[...values, values[0]].join(";")} keyTimes={TIMES} dur="3.2s" repeatCount={LOOPS} />;
}

function Picture({ move, frame, play, ...props }: { move: Move; frame: number; play?: boolean } & SVGProps<SVGSVGElement>) {
  const shapes = useMemo(() => drawMove(move), [move]);
  const [x, y, width, height] = viewBox(shapes, Boolean(move.a));
  return (
    <svg viewBox={`${x} ${y} ${width} ${height}`} aria-hidden="true" {...props}>
      {move.a ? <line x1={x} x2={x + width} y1={113} y2={113} stroke="var(--color-line)" strokeWidth={2} /> : null}
      {shapes.map((shape, index) => {
        const points = shape.frames[frame]!;
        return shape.kind === "line" ? (
          <polyline key={index} points={text(points)} fill="none" stroke={TONE[shape.tone]} strokeWidth={shape.w} strokeLinecap="round" strokeLinejoin="round">
            {play ? <Moving name="points" shape={shape} read={text} /> : null}
          </polyline>
        ) : (
          <circle key={index} cx={round(points[0]![0])} cy={round(points[0]![1])} r={shape.r} fill={TONE[shape.tone]}>
            {play ? <Moving name="cx" shape={shape} read={([point]) => String(round(point![0]))} /> : null}
            {play ? <Moving name="cy" shape={shape} read={([point]) => String(round(point![1]))} /> : null}
          </circle>
        );
      })}
    </svg>
  );
}

/** Plays three times and stops, so nothing moves on screen for the whole set. A tap plays it again. */
export default function MoveFigure({ id, name, className }: { id: string; name: string; className?: string }) {
  const [plays, setPlays] = useState(0);
  const move = MOVES[id];
  if (!move) return null;
  const box = cn("overflow-hidden rounded-2xl bg-elevated shadow-ring", className);
  // Two still pictures for anyone who has asked their phone for less motion.
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    return (
      <div className={cn(box, "grid grid-cols-2")} role="img" aria-label={`${name}, start and finish`}>
        <Picture move={move} frame={0} className="size-full" />
        <Picture move={move} frame={FRAMES - 1} className="size-full" />
      </div>
    );
  }
  return (
    <button type="button" className={cn("press block", box)} aria-label={`Show how to do ${name} again`} onClick={() => setPlays((value) => value + 1)}>
      <Picture key={plays} move={move} frame={0} play className="size-full" />
    </button>
  );
}
