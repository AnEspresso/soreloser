import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { format, formatDistanceToNow } from "date-fns";
import { cardioDetails, cardioTitle, type CardioLog } from "@/lib/fitness/cardio";
import { getExercise } from "@/lib/fitness/catalog";
import { countLabel, countSuffix, formatDuration, formatVolume, formatWeight, workoutVolumeLb } from "@/lib/fitness/engine";
import { useFitness } from "@/lib/fitness/store";
import { PageHeader } from "./bits";
import type { Workout } from "@/lib/fitness/types";
import { Button, Card } from "./ui";

type Row = { at: string; workout: Workout } | { at: string; log: CardioLog };

export function HistoryList() {
  const history = useFitness((state) => state.history);
  const profile = useFitness((state) => state.profile);
  const cardio = useFitness((state) => state.cardio);
  const openCardio = useFitness((state) => state.openCardio);
  if (!profile) return null;
  const ordered: Row[] = [
    ...history.map((workout) => ({ at: workout.finishedAt ?? workout.createdAt, workout })),
    ...cardio.map((log) => ({ at: log.at, log })),
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <div className="rise">
      <PageHeader title="History" to="/" />
      <Button variant="secondary" className="mt-4 w-full" onClick={() => openCardio()}>
        Log a ride or class
      </Button>
      {ordered.length === 0 ? (
        <p className="mt-6 text-sm text-muted">Finished sessions land here, with the loads you actually used.</p>
      ) : (
        <ul className="mt-4 divide-y divide-line">
          {ordered.map((row) =>
            "log" in row ? (
              <li key={row.log.id}>
                <button type="button" className="block w-full py-3 text-left" onClick={() => openCardio(row.log.id)}>
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{cardioTitle(row.log)}</p>
                    <p className="shrink-0 text-sm text-muted">{formatDistanceToNow(new Date(row.log.at), { addSuffix: true })}</p>
                  </div>
                  <p className="text-sm text-muted">
                    {row.log.source === "bike" ? "Bike" : "Peloton"} · {cardioDetails(row.log)}
                  </p>
                </button>
              </li>
            ) : (
              <li key={row.workout.id}>
                <Link to="/history/$workoutId" params={{ workoutId: row.workout.id }} className="block py-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p className="font-medium">{row.workout.title}</p>
                    <p className="shrink-0 text-sm text-muted">
                      {row.workout.finishedAt ? formatDistanceToNow(new Date(row.workout.finishedAt), { addSuffix: true }) : ""}
                    </p>
                  </div>
                  <p className="text-sm text-muted">
                    {row.workout.entries.length} movements
                    {row.workout.prs.length ? ` · ${row.workout.prs.length} PR` : ""}
                    {row.workout.durationSec ? ` · ${formatDuration(row.workout.durationSec)}` : ""}
                  </p>
                </Link>
              </li>
            ),
          )}
        </ul>
      )}
    </div>
  );
}

export function HistoryDetail() {
  const { workoutId } = useParams({ from: "/history/$workoutId" });
  const navigate = useNavigate();
  const workout = useFitness((state) => state.history.find((item) => item.id === workoutId));
  const profile = useFitness((state) => state.profile);
  const repeatWorkout = useFitness((state) => state.repeatWorkout);
  const openInjuryLog = useFitness((state) => state.openInjuryLog);
  const injuries = useFitness((state) => state.injuries);
  if (!profile) return null;
  if (!workout) {
    return (
      <div className="pt-6">
        <PageHeader title="Missing session" to="/history" />
      </div>
    );
  }
  const volume = workoutVolumeLb(workout);
  return (
    <div className="rise">
      <PageHeader
        title={workout.title}
        to="/history"
        kicker={workout.finishedAt ? format(new Date(workout.finishedAt), "EEEE, MMMM d") : undefined}
      />
      <p className="mt-3 text-sm text-muted">
        {formatDuration(workout.durationSec ?? 0)} · {formatVolume(volume, profile.units)} {profile.units}
        {workout.deload ? " · shortened" : ""}
      </p>
      <div className="mt-5 space-y-3">
        {workout.entries.map((entry) => {
          const exercise = getExercise(entry.exerciseId);
          const pr = workout.prs.find((item) => item.exerciseId === entry.exerciseId);
          return (
            <Card key={entry.exerciseId}>
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-medium">{exercise?.name ?? "Movement"}</h2>
                {pr ? <span className="text-xs text-good">PR</span> : null}
                {entry.rehabFor ? <span className="text-xs text-muted">Rehab, {entry.rehabFor.toLowerCase()}</span> : null}
              </div>
              <ul className="mt-2 space-y-1 text-sm tabular-nums">
                {entry.sets.map((set) => (
                  <li key={set.id} className={set.completed ? "text-fg" : "text-faint"}>
                    {set.warmup ? "Warm-up" : "Set"} · {entry.rehabFor ? "" : `${formatWeight(set.weightLb, profile.units)} ${profile.units} × `}{set.reps}
                    {entry.rehabFor && exercise ? ` ${countLabel(exercise)}` : countSuffix(exercise)}
                    {set.rpe ? ` · effort ${set.rpe}` : ""}
                    {set.completed ? "" : " · skipped"}
                  </li>
                ))}
              </ul>
            </Card>
          );
        })}
      </div>
      <Button
        className="mt-6 w-full"
        size="lg"
        onClick={() => {
          repeatWorkout(workout.id);
          void navigate({ to: "/session" });
        }}
      >
        Train this again
      </Button>
      {injuries.some((injury) => injury.suspectWorkoutId === workout.id && injury.phase !== "clear") ? (
        <p className="mt-3 text-sm text-muted">An injury is tied to this session. The plan is already working around it.</p>
      ) : (
        <Button
          variant="secondary"
          className="mt-2 w-full"
          onClick={() => openInjuryLog({ onset: "next-day", workoutId: workout.id })}
        >
          Something felt off after this
        </Button>
      )}
    </div>
  );
}
