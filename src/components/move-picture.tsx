import { lazy, Suspense } from "react";
import type { Exercise } from "@/lib/fitness/types";
import { hasPicture } from "@/lib/moves/missing";
import { cn } from "@/lib/utils";

const MoveFigure = lazy(() => import("./move-figure"));

/** Holds the space while the drawings load, so the set buttons don't jump under a thumb. */
export function MovePicture({ exercise, className }: { exercise: Exercise; className?: string }) {
  if (!hasPicture(exercise)) return null;
  const size = cn("aspect-[6/5] shrink-0", className);
  return (
    <Suspense fallback={<div className={cn("rounded-2xl bg-elevated shadow-ring", size)} />}>
      <MoveFigure key={exercise.id} id={exercise.id} name={exercise.name} className={size} />
    </Suspense>
  );
}
