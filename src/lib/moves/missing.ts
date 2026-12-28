import type { Exercise } from "../fitness/types.ts";

/** Every move in the library is drawn. One that someone added themselves isn't. */
export function hasPicture(exercise: Exercise): boolean {
  return !exercise.custom;
}
