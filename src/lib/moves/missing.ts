import type { Exercise } from "../fitness/types.ts";

/** Moves where the forearm turns in place. A flat drawing can't show it, and a wrong picture is worse than none. */
export const NO_PICTURE: readonly string[] = ["rehab-forearm-turn", "rehab-band-supination"];

export function hasPicture(exercise: Exercise): boolean {
  return !exercise.custom && !NO_PICTURE.includes(exercise.id);
}
