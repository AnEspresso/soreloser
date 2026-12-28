import { useNavigate, useParams } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { getExercise } from "@/lib/fitness/catalog";
import { bestSetE1rm, e1rmSeries, formatWeight } from "@/lib/fitness/engine";
import { avoidReason, lightReason, restrictionFor } from "@/lib/fitness/injuries";
import { useFitness } from "@/lib/fitness/store";
import { KIT_LABEL, MUSCLE_LABEL } from "@/lib/fitness/types";
import { PageHeader } from "./bits";
import { MovePicture } from "./move-picture";
import { Button, Card } from "./ui";

export function ExerciseView() {
  const { exerciseId } = useParams({ from: "/library/$exerciseId" });
  const navigate = useNavigate();
  const profile = useFitness((state) => state.profile);
  const history = useFitness((state) => state.history);
  const injuries = useFitness((state) => state.injuries);
  const addExercise = useFitness((state) => state.addExercise);
  const removeCustom = useFitness((state) => state.removeCustom);
  const exercise = getExercise(exerciseId);
  const [Chart, setChart] = useState<typeof import("./charts").LiftChart | null>(null);

  useEffect(() => {
    void import("./charts").then((mod) => setChart(() => mod.LiftChart));
  }, []);

  if (!profile) return null;
  if (!exercise) {
    return (
      <div className="pt-8">
        <PageHeader title="Missing movement" to="/library" />
        <p className="mt-3 text-sm text-muted">That movement is not in the library anymore.</p>
      </div>
    );
  }

  const series = e1rmSeries(history, exercise.id, profile.units, profile.bodyWeightLb);
  let best: number | null = null;
  const appearances = history.flatMap((workout) => {
    const entry = workout.entries.find((item) => item.exerciseId === exercise.id);
    if (!entry || !workout.finishedAt) return [];
    const estimate = bestSetE1rm(exercise, entry.sets, profile.bodyWeightLb);
    if (estimate != null && (best == null || estimate > best)) best = estimate;
    return [{ at: workout.finishedAt, entry, id: workout.id }];
  });

  const blocked = avoidReason(exercise, injuries);
  const lighter = blocked ? null : lightReason(exercise, injuries);

  return (
    <div className="rise">
      <PageHeader title={exercise.name} to="/library" kicker={`${MUSCLE_LABEL[exercise.primary[0]!]} · ${KIT_LABEL[exercise.kit]}`} />
      <div className="mt-4 flex flex-wrap gap-2 text-sm text-muted">
        {exercise.secondary.map((muscle) => (
          <span key={muscle}>Also {MUSCLE_LABEL[muscle].toLowerCase()}</span>
        ))}
        {exercise.custom ? <span>Custom</span> : null}
      </div>
      <MovePicture exercise={exercise} className="mt-4 w-full max-w-sm" />
      <ol className="mt-4 space-y-2">
        {exercise.cues.map((cue, index) => (
          <li key={cue} className="text-sm text-muted">
            {index + 1}. {cue}
          </li>
        ))}
      </ol>
      {blocked ? <p className="mt-4 text-sm text-warn">{blocked}</p> : null}
      {lighter ? <p className="mt-4 text-sm text-muted">{lighter}</p> : null}
      <div className="mt-6 grid grid-cols-2 gap-2">
        <Card>
          <p className="text-sm text-muted">Best est. 1RM</p>
          <p className="mt-1 text-2xl font-medium tabular-nums">{best == null ? "—" : `${formatWeight(best, profile.units)} ${profile.units}`}</p>
        </Card>
        <Card>
          <p className="text-sm text-muted">Sessions</p>
          <p className="mt-1 text-2xl font-medium tabular-nums">{appearances.length}</p>
        </Card>
      </div>
      <div className="mt-4">
        {series.length >= 2 && Chart ? <Chart data={series} /> : <p className="text-sm text-muted">Log this lift twice with load to see the trend.</p>}
      </div>
      <Button
        className="mt-6 w-full"
        size="lg"
        disabled={Boolean(exercise.rehab) || restrictionFor(exercise, injuries) === "avoid"}
        onClick={() => {
          addExercise(exercise.id);
          void navigate({ to: "/session" });
        }}
      >
        {blocked ? "Out of the plan" : "Add to session"}
      </Button>
      {exercise.custom ? (
        <Button
          variant="ghost"
          className="mt-2 w-full"
          onClick={() => {
            if (removeCustom(exercise.id)) void navigate({ to: "/library" });
          }}
        >
          Delete custom movement
        </Button>
      ) : null}
      <ul className="mt-6 divide-y divide-line">
        {[...appearances].reverse().slice(0, 6).map((item) => (
          <li key={item.id} className="py-3 text-sm">
            <p className="text-muted">{new Date(item.at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</p>
            <p className="mt-1 tabular-nums">
              {item.entry.sets
                .filter((set) => set.completed && !set.warmup)
                .map((set) => `${formatWeight(set.weightLb, profile.units)} × ${set.reps}`)
                .join("  ·  ") || "Logged"}
              {exercise.perSide ? " each side" : ""}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
