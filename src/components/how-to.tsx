import type { Exercise } from "@/lib/fitness/types";
import { cn } from "@/lib/utils";

const PARTS = ["Set up", "Move", "Watch"] as const;

/** How to do a move, in the fewest words that still leave nothing important out. */
export function HowTo({ exercise, className }: { exercise: Exercise; className?: string }) {
  const { cues, rehab } = exercise;
  if (!cues.length) return null;
  const lines = cues.map((text, index) => ({ label: cues.length === PARTS.length ? PARTS[index]! : "", text }));
  if (rehab?.tempo) lines.splice(Math.min(2, lines.length), 0, { label: "Count", text: `${rehab.tempo}.` });
  return (
    <dl className={cn("space-y-1.5 text-sm", className)}>
      {lines.map(({ label, text }) => (
        <div key={text} className="flex gap-3">
          {label ? <dt className="w-13 shrink-0 text-faint">{label}</dt> : null}
          <dd className="text-fg">{text}</dd>
        </div>
      ))}
    </dl>
  );
}
