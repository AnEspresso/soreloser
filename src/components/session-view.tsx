import { Drawer } from "vaul";
import { useNavigate } from "@tanstack/react-router";
import { format } from "date-fns";
import { Check, ChevronLeft, ChevronRight, Minus, Plus, Volume2, VolumeX } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { getExercise } from "@/lib/fitness/catalog";
import {
  alternatives,
  formatClock,
  formatDuration,
  formatVolume,
  formatWeight,
  fromDisplay,
  lastEntry,
  countLabel,
  loadCaption,
  plateBreakdown,
  plateLabel,
  uiStep,
  workoutVolumeLb,
} from "@/lib/fitness/engine";
import { hottestRegion } from "@/lib/fitness/injuries";
import { isBlocked } from "@/lib/fitness/rehab";
import { useFitness } from "@/lib/fitness/store";
import { KIT_LABEL, MUSCLE_LABEL } from "@/lib/fitness/types";
import { cn } from "@/lib/utils";
import { Confirm } from "./bits";
import { BodyDetailsPrompt } from "./body-details";
import { HowTo } from "./how-to";
import { MovePicture } from "./move-picture";
import { personName } from "./people";
import { Button } from "./ui";

export function SessionView() {
  const navigate = useNavigate();
  const profile = useFitness((state) => state.profile);
  const active = useFitness((state) => state.active);
  const history = useFitness((state) => state.history);
  const summaryId = useFitness((state) => state.summaryId);
  const restUntil = useFitness((state) => state.restUntil);
  const muted = useFitness((state) => state.muted);
  const startSession = useFitness((state) => state.startSession);
  const planSession = useFitness((state) => state.planSession);
  const toggleSet = useFitness((state) => state.toggleSet);
  const updateSet = useFitness((state) => state.updateSet);
  const addSet = useFitness((state) => state.addSet);
  const removeExercise = useFitness((state) => state.removeExercise);
  const swapExercise = useFitness((state) => state.swapExercise);
  const finishSession = useFitness((state) => state.finishSession);
  const discardSession = useFitness((state) => state.discardSession);
  const clearSummary = useFitness((state) => state.clearSummary);
  const setRest = useFitness((state) => state.setRest);
  const addRest = useFitness((state) => state.addRest);
  const setMuted = useFitness((state) => state.setMuted);
  const injuries = useFitness((state) => state.injuries);
  const openInjuryLog = useFitness((state) => state.openInjuryLog);

  const people = useFitness((state) => state.people);
  const personId = useFitness((state) => state.personId);
  const whose = people.length > 1 ? personName(people.find((person) => person.id === personId)) : null;

  const summary = history.find((workout) => workout.id === summaryId);
  const [index, setIndexOnly] = useState(0);
  // Kept outside the page too, so a reload in the middle of a workout comes back to the same exercise.
  const setIndex = (next: number) => {
    setIndexOnly(next);
    if (active) keepPlace(active.id, next);
  };
  const [swapOpen, setSwapOpen] = useState(false);
  const [endOpen, setEndOpen] = useState(false);
  const [discardOpen, setDiscardOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const previousRemain = useRef<number | null>(null);

  useEffect(() => {
    if (!active?.startedAt && restUntil == null) return;
    const id = window.setInterval(() => setNow(Date.now()), 250);
    return () => window.clearInterval(id);
  }, [active?.startedAt, restUntil]);

  useEffect(() => {
    if (restUntil == null) {
      previousRemain.current = null;
      return;
    }
    const remain = restUntil - now;
    if (previousRemain.current != null && previousRemain.current > 0 && remain <= 0) beep(muted);
    previousRemain.current = remain;
    if (remain < -2500) setRest(null);
  }, [now, restUntil, muted, setRest]);

  useEffect(() => {
    if (!active) return;
    const firstOpen = active.entries.findIndex((entry) => entry.sets.some((set) => !set.warmup && !set.completed));
    setIndexOnly(placeIn(active.id) ?? (firstOpen >= 0 ? firstOpen : 0));
    // Only a different session moves the screen. A ticked set must not.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active?.id]);

  const strip = useRef<HTMLDivElement>(null);
  const centered = useRef(false);
  const chosen = active ? `${active.id} ${Math.min(index, active.entries.length - 1)} ${active.entries.map((item) => item.exerciseId).join()}` : "";
  useEffect(() => {
    const row = strip.current;
    const pill = row?.querySelector<HTMLElement>("[aria-current]");
    if (!row || !pill) return;
    const left = pill.offsetLeft - (row.clientWidth - pill.offsetWidth) / 2;
    const calm = !centered.current || window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    row.scrollTo?.({ left, behavior: calm ? "auto" : "smooth" });
    centered.current = true;
  }, [chosen]);

  if (!profile) return null;

  if (!active && summary) {
    return (
      <Summary
        units={profile.units}
        onDone={() => {
          clearSummary();
          void navigate({ to: "/" });
        }}
      />
    );
  }

  if (!active) {
    return (
      <div className="rise pt-10">
        <h1 className="text-3xl font-medium">No session yet</h1>
        <p className="mt-2 max-w-md text-sm text-muted">Build one from today’s recovery, or start from the library.</p>
        <Button
          className="mt-6"
          onClick={() => {
            planSession(false);
            void navigate({ to: "/" });
          }}
        >
          Build a session
        </Button>
      </div>
    );
  }

  const safeIndex = Math.min(index, active.entries.length - 1);
  const entry = active.entries[safeIndex];
  const exercise = entry ? getExercise(entry.exerciseId) : undefined;
  const elapsed = active.startedAt ? Math.max(0, now - new Date(active.startedAt).getTime()) : 0;
  const remain = restUntil == null ? null : restUntil - now;
  const logged = active.entries.some((item) => item.sets.some((set) => set.completed && !set.warmup));
  const options = exercise && !exercise.rehab ? alternatives(exercise, profile, active.entries.map((item) => item.exerciseId), injuries) : [];
  const blocked = exercise ? isBlocked(exercise, injuries) : false;
  const rehab = exercise?.rehab;
  const sore = entry?.rehabFor?.match(/^(Left|Right) /)?.[1];

  return (
    <div className="rise pt-4">
      <header className="flex items-center justify-between gap-3">
        <button type="button" className="press h-11 px-1 text-sm text-muted" onClick={() => (logged ? setEndOpen(true) : setDiscardOpen(true))}>
          End
        </button>
        <p className="truncate text-sm tabular-nums text-muted">
          {whose ? <span className="text-fg">{whose} · </span> : null}
          {active.startedAt ? formatClock(elapsed) : active.title}
        </p>
        <button type="button" className="press grid size-11 place-items-center" aria-label={muted ? "Unmute timer" : "Mute timer"} onClick={() => setMuted(!muted)}>
          {muted ? <VolumeX className="size-5" /> : <Volume2 className="size-5" />}
        </button>
      </header>

      {/* The padding lets the first and the last one reach the middle too. */}
      <div ref={strip} className="no-scrollbar relative mt-3 flex gap-2 overflow-x-auto px-[50%] pb-1">
        {active.entries.map((item, itemIndex) => {
          const name = getExercise(item.exerciseId)?.name ?? "Move";
          const done = item.sets.filter((set) => !set.warmup).every((set) => set.completed);
          return (
            <button
              key={item.exerciseId}
              type="button"
              aria-current={itemIndex === safeIndex ? "step" : undefined}
              onClick={() => setIndex(itemIndex)}
              className={cn(
                "press h-11 shrink-0 rounded-full px-3 text-sm",
                itemIndex === safeIndex ? "bg-accent text-accent-fg" : done ? "bg-subtle text-fg" : "bg-subtle text-muted",
              )}
            >
              {name}
            </button>
          );
        })}
      </div>

      {profile.sex ? null : (
        <div className="mt-4">
          <BodyDetailsPrompt />
        </div>
      )}

      {entry && exercise ? (
        <div className="mt-4">
          <p className="text-sm text-muted">
            {safeIndex + 1} of {active.entries.length} · {entry.rehabFor ? `Rehab, ${entry.rehabFor.toLowerCase()}` : MUSCLE_LABEL[exercise.primary[0]!]} · {KIT_LABEL[exercise.kit]}
          </p>
          <h1 className="mt-1 text-3xl font-medium">{exercise.name}</h1>
          <MovePicture exercise={exercise} className="mt-3 max-w-md" />
          <HowTo exercise={exercise} className="mt-3" />
          {rehab?.ownSide && sore ? (
            <p className="mt-3 text-sm text-muted">
              {sore} side first, then the other side the same way. The source only asks for the sore side.
            </p>
          ) : null}
          {rehab ? (
            <p className="mt-3 text-sm text-faint">
              It should not hurt. Stop if it does, and see a professional if pain is severe or getting worse. From{" "}
              <a className="underline" href={rehab.source.url} target="_blank" rel="noreferrer">
                {rehab.source.title}
              </a>
              , {rehab.source.org}.{rehab.ownDose ? " The source gives no count, so the sets and reps are this app's." : ""}
            </p>
          ) : null}
          {!rehab && blocked ? <p className="mt-3 text-sm text-warn">Logged. Leave the rest if you need to. It stays out of the next sessions.</p> : null}
          <div className="mt-2 -ml-2 flex text-sm">
            {rehab ? null : (
              <button type="button" className="press h-11 px-2" onClick={() => setSwapOpen(true)}>
                Swap
              </button>
            )}
            <button type="button" className="press h-11 px-2 text-muted" onClick={() => addSet(entry.exerciseId)}>
              Add set
            </button>
            <button
              type="button"
              className="press h-11 px-2 text-muted disabled:opacity-40"
              disabled={active.entries.length <= 1}
              onClick={() => {
                removeExercise(entry.exerciseId);
                setIndex(Math.max(0, safeIndex - 1));
              }}
            >
              Remove
            </button>
            {rehab || blocked ? null : (
              <button
                type="button"
                className="press ml-auto h-11 text-warn"
                onClick={() =>
                  openInjuryLog({
                    onset: "during",
                    workoutId: active.id,
                    exerciseId: exercise.id,
                    region: hottestRegion(exercise),
                  })
                }
              >
                This bothered me
              </button>
            )}
          </div>

          {!rehab && entry.sets.some((set) => set.weightLb > 0) && !lastEntry(history, exercise.id) ? (
            <p className="mt-3 text-sm text-muted">First time here, so this weight is a guess. Change it if it feels wrong, and stop each set with 2 or 3 reps left.</p>
          ) : null}
          <ol className="mt-2 space-y-2">
            {entry.sets.map((set, setIndex) => {
              const workingIndex = entry.sets.slice(0, setIndex + 1).filter((item) => !item.warmup).length;
              const step = uiStep(exercise, profile.units);
              const caption = loadCaption(exercise);
              const plates = exercise.kit === "barbell" ? plateBreakdown(set.weightLb, profile.units) : null;
              return (
                <li key={set.id} className={cn("rounded-2xl bg-elevated p-3 shadow-ring", set.completed && "opacity-80")}>
                  <div className={cn("grid items-center gap-2", rehab ? "grid-cols-[2.5rem_1fr_2.75rem]" : "grid-cols-[2.5rem_1fr_1fr_2.75rem]")}>
                    <span className="text-sm text-muted">{set.warmup ? "W" : workingIndex}</span>
                    {rehab ? null : (
                      <Stepper
                        label={set.warmup ? "Warm-up weight" : `Set ${workingIndex} weight`}
                        value={formatWeight(set.weightLb, profile.units)}
                        onStep={(direction) => {
                          const current = Number(formatWeight(set.weightLb, profile.units));
                          const next = Math.max(0, current + direction * step);
                          updateSet(entry.exerciseId, set.id, { weightLb: fromDisplay(next, profile.units) });
                        }}
                        onChange={(raw) => {
                          const value = Number(raw);
                          if (Number.isFinite(value)) updateSet(entry.exerciseId, set.id, { weightLb: fromDisplay(Math.max(0, value), profile.units) });
                        }}
                      />
                    )}
                    <Stepper
                      label={`${exercise.metric === "sec" ? "Seconds" : "Reps"}${exercise.perSide ? ", each side" : ""}`}
                      value={String(set.reps)}
                      onStep={(direction) => updateSet(entry.exerciseId, set.id, { reps: Math.max(1, set.reps + direction) })}
                      onChange={(raw) => {
                        const value = Number(raw);
                        if (Number.isFinite(value)) updateSet(entry.exerciseId, set.id, { reps: Math.max(0, Math.round(value)) });
                      }}
                    />
                    <button
                      type="button"
                      aria-label={set.completed ? "Mark set incomplete" : "Complete set"}
                      onClick={() => {
                        if (active.status !== "active") startSession();
                        toggleSet(entry.exerciseId, set.id);
                      }}
                      className={cn(
                        "press grid size-11 place-items-center rounded-full border",
                        set.completed ? "border-accent bg-accent text-accent-fg" : "border-line-strong text-fg",
                      )}
                    >
                      {set.completed ? <Check className="size-4" /> : null}
                    </button>
                  </div>
                  <div className="mt-1 flex items-center justify-between pl-10 text-xs text-faint">
                    <span>
                      {rehab ? "" : `${profile.units}${caption ? ` ${caption}` : ""} · `}
                      {countLabel(exercise)}
                    </span>
                    {plates ? (
                      <span className="tabular-nums">
                        {plates.bar} bar · {plates.plates.length ? plates.plates.map(plateLabel).join(" · ") : "empty"} / side
                      </span>
                    ) : null}
                  </div>
                  {set.completed && !set.warmup && !rehab ? (
                    <div className="mt-2 flex gap-1 pl-10">
                      {[6, 7, 8, 9, 10].map((effort) => (
                        <button
                          key={effort}
                          type="button"
                          onClick={() => updateSet(entry.exerciseId, set.id, { rpe: effort })}
                          className={cn(
                            "press h-11 min-w-11 rounded-lg px-2 text-xs tabular-nums",
                            set.rpe === effort ? "bg-accent text-accent-fg" : "bg-subtle text-muted",
                          )}
                        >
                          {effort}
                        </button>
                      ))}
                      <span className="self-center pl-1 text-xs text-faint">effort</span>
                    </div>
                  ) : null}
                </li>
              );
            })}
          </ol>
        </div>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg">
        {/* The rest timer takes the place of the words Previous and Next, so it never covers a set. */}
        <div className="mx-auto flex max-w-5xl gap-2 px-4 py-3 pb-safe">
          <Button
            variant="secondary"
            className={remain == null ? "flex-1" : "w-11 shrink-0 px-0"}
            aria-label="Previous"
            disabled={safeIndex <= 0}
            onClick={() => setIndex(Math.max(0, safeIndex - 1))}
          >
            {remain == null ? "Previous" : <ChevronLeft className="mx-auto size-5" />}
          </Button>
          {remain != null ? (
            <div className="flex min-w-0 flex-1 items-center justify-between gap-1 rounded-lg bg-accent pr-1 pl-3 text-accent-fg" role="timer" aria-label="Rest">
              <p className="flex min-w-0 items-baseline gap-1.5">
                <span className="text-xs">{remain > 0 ? "Rest" : "Up"}</span>
                <span className="text-xl font-medium tabular-nums">{formatClock(remain)}</span>
              </p>
              <span className="flex shrink-0">
                <button type="button" className="press h-11 px-2 text-sm font-medium" onClick={() => addRest(15)}>
                  +15s
                </button>
                <button type="button" className="press h-11 px-2 text-sm font-medium" onClick={() => setRest(null)}>
                  Skip
                </button>
              </span>
            </div>
          ) : null}
          {safeIndex < active.entries.length - 1 ? (
            <Button className={remain == null ? "flex-1" : "w-11 shrink-0 px-0"} aria-label="Next" onClick={() => setIndex(safeIndex + 1)}>
              {remain == null ? "Next" : <ChevronRight className="mx-auto size-5" />}
            </Button>
          ) : (
            <Button className={remain == null ? "flex-1" : "shrink-0 px-3"} disabled={!logged} onClick={() => setEndOpen(true)}>
              Finish
            </Button>
          )}
        </div>
      </div>

      <Drawer.Root open={swapOpen} onOpenChange={setSwapOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-bg/80" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-elevated p-4 pb-safe">
            <Drawer.Handle className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />
            <Drawer.Title className="text-lg font-medium">Swap movement</Drawer.Title>
            <p className="mt-1 text-sm text-muted">Same muscles, equipment you actually have.</p>
            <ul className="drawer-scroll mt-4 divide-y divide-line">
              {options.length ? (
                options.map((option) => (
                  <li key={option.id}>
                    <button
                      type="button"
                      className="flex w-full items-center justify-between py-3 text-left"
                      onClick={() => {
                        if (!entry) return;
                        swapExercise(entry.exerciseId, option.id);
                        setSwapOpen(false);
                      }}
                    >
                      <span>
                        <span className="block font-medium">{option.name}</span>
                        <span className="text-sm text-muted">
                          {KIT_LABEL[option.kit]} · {MUSCLE_LABEL[option.primary[0]!]}
                        </span>
                      </span>
                    </button>
                  </li>
                ))
              ) : (
                <li className="py-6 text-sm text-muted">Nothing else fits your equipment or current injuries.</li>
              )}
            </ul>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>

      <Confirm
        open={endOpen}
        onOpenChange={setEndOpen}
        title="Finish session?"
        body={logged ? "Completed sets are saved to your history. Skipped work is left out." : "Log at least one working set first."}
        confirm="Finish"
        onConfirm={() => {
          if (!logged) return;
          finishSession();
        }}
      />
      <Confirm
        open={discardOpen}
        onOpenChange={setDiscardOpen}
        title="Discard this session?"
        body="Nothing is saved. You can build a new one from Today."
        confirm="Discard"
        danger
        onConfirm={() => {
          discardSession();
          void navigate({ to: "/" });
        }}
      />
    </div>
  );
}

function Summary({ units, onDone }: { units: "lb" | "kg"; onDone: () => void }) {
  const history = useFitness((state) => state.history);
  const summaryId = useFitness((state) => state.summaryId);
  const workout = history.find((item) => item.id === summaryId);
  const volume = useMemo(() => (workout ? workoutVolumeLb(workout) : 0), [workout]);
  if (!workout) return null;
  return (
    <div className="rise pt-8">
      <p className="text-sm text-muted">Session saved</p>
      <h1 className="mt-1 text-3xl font-medium">{workout.title}</h1>
      <p className="mt-2 text-sm text-muted">
        {workout.finishedAt ? format(new Date(workout.finishedAt), "EEEE, MMM d") : ""} · {formatDuration(workout.durationSec ?? 0)} ·{" "}
        {formatVolume(volume, units)} {units}
      </p>
      {workout.prs.length ? (
        <ul className="mt-6 space-y-2">
          {workout.prs.map((pr) => {
            const exercise = getExercise(pr.exerciseId);
            return (
              <li key={pr.exerciseId} className="rounded-2xl bg-elevated p-4 shadow-ring">
                <p className="text-xs text-good">PR</p>
                <p className="font-medium">{exercise?.name ?? "Movement"}</p>
                <p className="text-sm text-muted tabular-nums">
                  Est. 1RM {formatWeight(pr.prevLb, units)} → {formatWeight(pr.e1rmLb, units)} {units}
                </p>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-6 text-sm text-muted">No estimated 1RM records today. The log still counts.</p>
      )}
      <Button className="mt-8 w-full" size="lg" onClick={onDone}>
        Done
      </Button>
    </div>
  );
}

function Stepper({
  label,
  value,
  onStep,
  onChange,
}: {
  label: string;
  value: string;
  onStep: (direction: number) => void;
  onChange: (value: string) => void;
}) {
  return (
    <div className="flex h-11 items-center rounded-lg bg-subtle">
      <button type="button" aria-label={`Decrease ${label}`} className="grid size-11 place-items-center" onClick={() => onStep(-1)}>
        <Minus className="size-4" />
      </button>
      <input
        aria-label={label}
        inputMode="decimal"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onWheel={(event) => event.currentTarget.blur()}
        className="w-full min-w-0 bg-transparent text-center tabular-nums outline-none"
      />
      <button type="button" aria-label={`Increase ${label}`} className="grid size-11 place-items-center" onClick={() => onStep(1)}>
        <Plus className="size-4" />
      </button>
    </div>
  );
}

const PLACE_KEY = "soreloser-place";

function keepPlace(workoutId: string, index: number) {
  try {
    sessionStorage.setItem(PLACE_KEY, JSON.stringify({ workoutId, index }));
  } catch {
    /* only a convenience */
  }
}

function placeIn(workoutId: string): number | null {
  try {
    const place = JSON.parse(sessionStorage.getItem(PLACE_KEY) ?? "null") as { workoutId?: string; index?: number } | null;
    return place?.workoutId === workoutId && Number.isInteger(place.index) && place.index! >= 0 ? place.index! : null;
  } catch {
    return null;
  }
}

function beep(muted: boolean) {
  if (muted || typeof window === "undefined") return;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = "sine";
  oscillator.frequency.value = 740;
  gain.gain.value = 0.04;
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start();
  oscillator.stop(ctx.currentTime + 0.18);
  oscillator.onended = () => void ctx.close();
}
