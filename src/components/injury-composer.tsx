import { Drawer } from "vaul";
import { format } from "date-fns";
import { useMemo, useState } from "react";
import { getExercise } from "@/lib/fitness/catalog";
import {
  delayedNote,
  isMuscleSite,
  MUSCLE_SITES,
  ONSET_LABEL,
  ONSETS,
  PHASE_LABEL,
  phaseHint,
  REGIONS,
  SITE_LABEL,
  siteLoad,
  SIDES,
  SIDE_LABEL,
  suggestedPhase,
  type Injury,
  type InjurySeed,
  type Onset,
  type Phase,
  type Side,
  type Site,
} from "@/lib/fitness/injuries";
import { painWarning, REHAB_PAIN_LIMIT, rehabMovesFor, seeSomeone } from "@/lib/fitness/rehab";
import { useFitness } from "@/lib/fitness/store";
import type { Workout } from "@/lib/fitness/types";
import { cn } from "@/lib/utils";
import { Button, Chip, TextInput } from "./ui";

const LIVE_PHASES: Exclude<Phase, "clear">[] = ["out", "careful", "test"];

export function InjuryComposer() {
  const composer = useFitness((state) => state.injuryComposer);
  const injuries = useFitness((state) => state.injuries);
  if (!composer) return null;
  const editing = composer.editId ? injuries.find((injury) => injury.id === composer.editId && injury.phase !== "clear") : undefined;
  const key = editing?.id ?? `new:${composer.seed?.workoutId ?? ""}:${composer.seed?.exerciseId ?? ""}:${composer.seed?.region ?? ""}`;
  return <InjuryForm key={key} editing={editing} seed={composer.seed} />;
}

function InjuryForm({ editing, seed }: { editing?: Injury; seed?: InjurySeed }) {
  const history = useFitness((state) => state.history);
  const close = useFitness((state) => state.closeInjuryComposer);
  const logInjury = useFitness((state) => state.logInjury);
  const updateInjury = useFitness((state) => state.updateInjury);
  const clearInjury = useFitness((state) => state.clearInjury);

  const [region, setRegion] = useState<Site | null>(editing?.region ?? seed?.region ?? null);
  const [side, setSide] = useState<Side | null>(editing?.side ?? null);
  const [onset, setOnset] = useState<Onset>(editing?.onset ?? seed?.onset ?? "next-day");
  const [workoutId, setWorkoutId] = useState<string | null>(editing?.suspectWorkoutId ?? seed?.workoutId ?? null);
  const [exerciseId, setExerciseId] = useState<string | null>(editing?.suspectExerciseId ?? seed?.exerciseId ?? null);
  const [pain, setPain] = useState<number | null>(editing?.pain ?? null);
  const [phase, setPhase] = useState<Exclude<Phase, "clear">>(editing && editing.phase !== "clear" ? editing.phase : "careful");
  const [phaseLocked, setPhaseLocked] = useState(Boolean(editing));
  const [note, setNote] = useState(editing?.note ?? "");
  const [rehab, setRehab] = useState(editing?.rehab !== false);

  const recent = useMemo(() => {
    const rows = [...history].reverse().filter((workout) => workout.finishedAt).slice(0, 6);
    if (workoutId && !rows.some((workout) => workout.id === workoutId)) {
      const extra = history.find((workout) => workout.id === workoutId);
      if (extra) rows.unshift(extra);
    }
    return rows;
  }, [history, workoutId]);

  const selectedWorkout = recent.find((workout) => workout.id === workoutId) ?? history.find((workout) => workout.id === workoutId);
  const movements = useMemo(() => {
    if (!selectedWorkout || !region) return [];
    return selectedWorkout.entries
      .map((entry) => getExercise(entry.exerciseId))
      .filter((exercise): exercise is NonNullable<typeof exercise> => Boolean(exercise))
      .sort((a, b) => siteLoad(b, region) - siteLoad(a, region) || a.name.localeCompare(b.name));
  }, [selectedWorkout, region]);

  const syncPhase = (next: { pain: number | null; onset: Onset; exerciseId: string | null; region: Site | null }, locked = phaseLocked) => {
    if (locked || next.pain == null || !next.region) return;
    const exercise = next.exerciseId ? getExercise(next.exerciseId) : undefined;
    const load = exercise ? siteLoad(exercise, next.region) : 0;
    setPhase(suggestedPhase(next.pain, next.onset, load));
  };

  const fromSession = onset !== "crept" && onset !== "outside";

  const save = () => {
    if (!region || !side || pain == null) return;
    if (editing) {
      updateInjury(editing.id, { phase, pain, note, side, rehab });
      close();
      return;
    }
    logInjury({
      region,
      side,
      onset,
      phase,
      pain,
      note,
      rehab,
      suspectExerciseId: fromSession ? exerciseId ?? undefined : undefined,
      suspectWorkoutId: fromSession ? workoutId ?? undefined : undefined,
    });
  };

  return (
    <Drawer.Root open onOpenChange={(open) => { if (!open) close(); }}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-bg/80" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-elevated p-4 pb-safe">
          <Drawer.Handle className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />
          <div className="drawer-scroll">
            <Drawer.Title className="text-lg font-medium">{editing ? "Update injury" : "Log an injury"}</Drawer.Title>
            <p className="mt-1 text-sm text-muted">It counts even if the set felt fine. The plan works around it until you clear it.</p>
            <FormBody
              editing={Boolean(editing)}
              region={region}
              side={side}
              onset={onset}
              workoutId={workoutId}
              exerciseId={exerciseId}
              pain={pain}
              phase={phase}
              note={note}
              recent={recent}
              movements={movements}
              suspectName={editing?.suspectExerciseId ? getExercise(editing.suspectExerciseId)?.name : undefined}
              onRegion={(item) => {
                setRegion(item);
                syncPhase({ pain, onset, exerciseId, region: item });
              }}
              onSide={setSide}
              onOnset={(item) => {
                setOnset(item);
                syncPhase({ pain, onset: item, exerciseId, region });
              }}
              onWorkout={(id) => {
                setWorkoutId(id);
                const workout = recent.find((item) => item.id === id);
                if (workout && exerciseId && !workout.entries.some((entry) => entry.exerciseId === exerciseId)) {
                  setExerciseId(null);
                  syncPhase({ pain, onset, exerciseId: null, region });
                }
              }}
              onExercise={(id) => {
                setExerciseId(id);
                syncPhase({ pain, onset, exerciseId: id, region });
              }}
              onPain={(value) => {
                setPain(value);
                syncPhase({ pain: value, onset, exerciseId, region });
              }}
              onPhase={(item) => {
                setPhase(item);
                setPhaseLocked(true);
              }}
              onNote={setNote}
            />
            {region && pain != null ? (
              <RehabNote
                injury={{
                  id: editing?.id ?? "draft",
                  region,
                  side: side ?? "both",
                  onset,
                  phase,
                  pain,
                  noticedAt: "",
                  note: "",
                  createdAt: "",
                  checks: editing && pain !== editing.pain ? [...editing.checks, { at: "", pain }] : editing?.checks ?? [],
                  rehab,
                }}
                on={rehab}
                onToggle={setRehab}
              />
            ) : null}
            {region ? (
              <div className="mt-4 rounded-2xl bg-subtle p-3 text-sm">
                <p className="font-medium">When to see someone</p>
                <ul className="mt-1 space-y-2 text-muted">
                  {seeSomeone(region).map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </div>
            ) : null}
            <Button className="mt-5 w-full" size="lg" disabled={!region || !side || pain == null} onClick={save}>
              {editing ? "Save" : "Keep it out of the plan"}
            </Button>
            {editing ? (
              <Button variant="ghost" className="mt-2 w-full" onClick={() => clearInjury(editing.id)}>
                Mark clear
              </Button>
            ) : null}
            <p className="mt-3 text-sm text-faint">This changes programming only. It is not a diagnosis.</p>
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function FormBody({
  editing,
  region,
  side,
  onset,
  workoutId,
  exerciseId,
  pain,
  phase,
  note,
  recent,
  movements,
  suspectName,
  onRegion,
  onSide,
  onOnset,
  onWorkout,
  onExercise,
  onPain,
  onPhase,
  onNote,
}: {
  editing: boolean;
  region: Site | null;
  side: Side | null;
  onset: Onset;
  workoutId: string | null;
  exerciseId: string | null;
  pain: number | null;
  phase: Exclude<Phase, "clear">;
  note: string;
  recent: Workout[];
  movements: ReturnType<typeof getExercise>[];
  suspectName?: string;
  onRegion: (region: Site) => void;
  onSide: (side: Side) => void;
  onOnset: (onset: Onset) => void;
  onWorkout: (id: string) => void;
  onExercise: (id: string | null) => void;
  onPain: (pain: number) => void;
  onPhase: (phase: Exclude<Phase, "clear">) => void;
  onNote: (note: string) => void;
}) {
  const moves = movements.filter((exercise): exercise is NonNullable<typeof exercise> => Boolean(exercise));
  return (
    <>
      {(
        [
          ["Joint", REGIONS],
          ["Muscle", MUSCLE_SITES],
        ] as const
      ).map(([label, sites]) => (
        <div key={label}>
          <p className="mt-5 mb-2 text-sm text-muted">{label}</p>
          <div className="flex flex-wrap gap-2">
            {sites.map((item: Site) => (
              <Chip key={item} selected={region === item} onClick={() => onRegion(item)}>
                {SITE_LABEL[item]}
              </Chip>
            ))}
          </div>
        </div>
      ))}

      <p className="mt-5 mb-2 text-sm text-muted">Side</p>
      <div className="flex flex-wrap gap-2">
        {SIDES.map((item) => (
          <Chip key={item} selected={side === item} onClick={() => onSide(item)}>
            {SIDE_LABEL[item]}
          </Chip>
        ))}
      </div>

      {editing ? (
        <p className="mt-4 text-sm text-muted">
          {ONSET_LABEL[onset]}
          {suspectName ? ` · ${suspectName}` : ""}
        </p>
      ) : (
        <>
          <p className="mt-5 mb-2 text-sm text-muted">When you noticed</p>
          <div className="grid grid-cols-2 gap-2">
            {ONSETS.map((item) => (
              <Chip key={item} className={cn("w-full", item === "outside" && "col-span-2")} selected={onset === item} onClick={() => onOnset(item)}>
                {ONSET_LABEL[item]}
              </Chip>
            ))}
          </div>
        </>
      )}

      {editing || onset === "crept" || onset === "outside" ? null : (
        <>
          <p className="mt-5 mb-2 text-sm text-muted">Which session</p>
          {recent.length === 0 ? (
            <p className="text-sm text-muted">No finished session yet. You can still log the spot.</p>
          ) : (
            <ul className="space-y-1">
              {recent.map((workout) => (
                <li key={workout.id}>
                  <button
                    type="button"
                    onClick={() => onWorkout(workout.id)}
                    className={cn("press w-full rounded-2xl px-3 py-3 text-left", workoutId === workout.id ? "bg-subtle" : "")}
                  >
                    <span className="font-medium">{workout.title}</span>
                    <span className="mt-0.5 block text-sm text-muted">
                      {workout.finishedAt ? format(new Date(workout.finishedAt), "EEEE, MMM d") : ""}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {moves.length ? (
            <>
              <p className="mt-5 mb-2 text-sm text-muted">Which movement</p>
              <ul className="space-y-1">
                <li>
                  <button
                    type="button"
                    className={cn("press w-full rounded-2xl px-3 py-3 text-left", exerciseId == null ? "bg-subtle" : "")}
                    onClick={() => onExercise(null)}
                  >
                    Not sure which
                  </button>
                </li>
                {moves.map((exercise) => {
                  const hint = region ? delayedNote(exercise, region) : null;
                  return (
                    <li key={exercise.id}>
                      <button
                        type="button"
                        className={cn("press w-full rounded-2xl px-3 py-3 text-left", exerciseId === exercise.id ? "bg-subtle" : "")}
                        onClick={() => onExercise(exercise.id)}
                      >
                        <span className="font-medium">{exercise.name}</span>
                        {hint ? <span className="mt-0.5 block text-sm text-warn">{hint}</span> : null}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : null}
        </>
      )}

      <p className="mt-5 mb-2 text-sm text-muted">Pain now, 0 to 10</p>
      <div className="grid grid-cols-6 gap-1">
        {Array.from({ length: 11 }, (_, value) => (
          <button
            key={value}
            type="button"
            onClick={() => onPain(value)}
            className={cn("press h-11 rounded-lg text-sm tabular-nums", pain === value ? "bg-accent text-accent-fg" : "bg-subtle text-muted")}
          >
            {value}
          </button>
        ))}
      </div>

      <p className="mt-5 mb-2 text-sm text-muted">How the plan should treat it</p>
      <div className="grid grid-cols-3 gap-2">
        {LIVE_PHASES.map((item) => (
          <Chip key={item} className="w-full" selected={phase === item} onClick={() => onPhase(item)}>
            {PHASE_LABEL[item]}
          </Chip>
        ))}
      </div>
      {region ? <p className="mt-2 text-sm text-muted">{phaseHint(phase, region)}</p> : null}

      <label className="mt-5 block text-sm text-muted">
        Note
        <TextInput className="mt-2" maxLength={140} value={note} placeholder="Optional" onChange={(event) => onNote(event.target.value)} />
      </label>
    </>
  );
}

function RehabNote({ injury, on, onToggle }: { injury: Injury; on: boolean; onToggle: (on: boolean) => void }) {
  const equipment = useFitness((state) => state.profile?.equipment);
  const injuries = useFitness((state) => state.injuries);
  const warning = painWarning(injury);
  const moves = rehabMovesFor(injury, equipment ?? [], [injury, ...injuries.filter((item) => item.id !== injury.id)]);
  return (
    <div className="mt-5">
      <label className="flex min-h-11 items-center justify-between gap-3 text-sm">
        <span>Add rehab moves to my workouts</span>
        <input type="checkbox" className="size-5" checked={on} onChange={(event) => onToggle(event.target.checked)} />
      </label>
      {warning ? <p className="mt-1 text-sm text-warn">{warning}</p> : null}
      {on && injury.pain < REHAB_PAIN_LIMIT && !warning && moves.length ? (
        <p className="mt-1 text-sm text-muted">
          Starts with {moves.map((move) => move.name.toLowerCase()).join(", ")}. They should not hurt{isMuscleSite(injury.region) ? ", and next-day soreness there means do less" : ""}.
        </p>
      ) : null}
    </div>
  );
}
