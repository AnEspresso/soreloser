import { Link, useNavigate } from "@tanstack/react-router";
import { format, isSameDay, startOfWeek, addDays } from "date-fns";
import { useEffect } from "react";
import { cardioDetails, cardioThisWeek, cardioTitle } from "@/lib/fitness/cardio";
import { getExercise } from "@/lib/fitness/catalog";
import {
  estimateMinutes,
  freshnessMap,
  freshnessNote,
  isTrainingDay,
  readinessLabel,
  sessionsThisWeek,
} from "@/lib/fitness/engine";
import { activeInjuries, checkInTarget, injuryClause, injuryTitle, likelyCulprit, PHASE_LABEL } from "@/lib/fitness/injuries";
import { LOADS } from "@/lib/fitness/loads";
import { painWarning } from "@/lib/fitness/rehab";
import { dayKey, formatMin } from "@/lib/fitness/schedule";
import { useFitness } from "@/lib/fitness/store";
import { MUSCLE_LABEL, MUSCLE_ORDER, WEEK_DISPLAY } from "@/lib/fitness/types";
import { cn } from "@/lib/utils";
import { BackupReminder } from "./backup";
import { BodyDetailsPrompt } from "./body-details";
import { Section, Stat } from "./bits";
import { PeopleSwitch } from "./people";
import { ScheduleCard } from "./schedule-panel";
import { useTrainingPlan } from "@/lib/fitness/use-plan";
import { Button, Card } from "./ui";
import { CardioGoalCard } from "./week";

export function Today() {
  const navigate = useNavigate();
  const profile = useFitness((state) => state.profile);
  const history = useFitness((state) => state.history);
  const active = useFitness((state) => state.active);
  const planSession = useFitness((state) => state.planSession);
  const startSession = useFitness((state) => state.startSession);
  const discardSession = useFitness((state) => state.discardSession);
  const injuries = useFitness((state) => state.injuries);
  const dismissedChecks = useFitness((state) => state.dismissedChecks);
  const openInjuryLog = useFitness((state) => state.openInjuryLog);
  const openInjuryEdit = useFitness((state) => state.openInjuryEdit);
  const dismissCheck = useFitness((state) => state.dismissCheck);
  const cardio = useFitness((state) => state.cardio);
  const openCardio = useFitness((state) => state.openCardio);
  const liftThroughRide = useFitness((state) => state.liftThroughRide);
  const plan = useTrainingPlan();

  useEffect(() => {
    // Plan when there's nothing planned, again once the ride that changed the plan is a day old, and again
    // when the plan was made with an older way of setting first weights.
    const stale = active?.status === "planned" && (active.loads !== LOADS || (active.ride && new Date(active.ride.until) <= new Date()));
    if (profile && (!active || stale)) planSession(false);
  }, [profile, active, planSession]);

  if (!profile) return null;
  const now = new Date();
  const fresh = freshnessMap(history, now, cardio);
  const week = cardioThisWeek(cardio, now);
  const recentCardio = [...cardio].reverse().slice(0, 2);
  const overall = Math.round(MUSCLE_ORDER.reduce((sum, muscle) => sum + fresh[muscle], 0) / MUSCLE_ORDER.length);
  const hour = now.getHours();
  const hello = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const name = profile.name.trim();
  const todayAdvice = plan?.days.find((day) => day.date === dayKey(now));
  const restDay = todayAdvice ? todayAdvice.kind !== "train" && todayAdvice.kind !== "done" : !isTrainingDay(profile, now);
  const kicker =
    active?.status === "active"
      ? "In progress"
      : todayAdvice?.kind === "train" && todayAdvice.startMin != null
        ? `Today · ${formatMin(todayAdvice.startMin)}`
        : todayAdvice?.kind === "done"
          ? "Done today"
          : restDay
            ? "Rest day · next session"
            : "Today";
  const last = [...history].reverse().find((workout) => workout.finishedAt);
  const weekStart = startOfWeek(now, { weekStartsOn: 1 });
  const minutes = active ? estimateMinutes(active) : 0;
  const doneCount = sessionsThisWeek(history, now);
  const hurting = activeInjuries(injuries);
  const followUp = checkInTarget(history, injuries, dismissedChecks, now);
  const culprit = followUp ? likelyCulprit(followUp) : null;
  const nextDay = Boolean(followUp?.finishedAt && !isSameDay(now, new Date(followUp.finishedAt)));
  const injuryLine = hurting.length ? injuryClause(injuries, active?.entries.map((entry) => entry.exerciseId) ?? []) : null;
  const injuryLineVisible = Boolean(injuryLine && active?.reason !== injuryLine && !active?.reason.includes(injuryLine ?? ""));

  return (
    <div className="rise">
      <header className="flex items-start justify-between gap-3 pt-6">
        <div>
          <p className="text-sm text-muted">{format(now, "EEEE, MMMM d")}</p>
          <h1 className="mt-1 text-3xl font-medium">{name ? `${hello}, ${name}` : hello}</h1>
        </div>
        <PeopleSwitch />
      </header>

      <div className="mt-6 grid gap-4 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] lg:items-start">
        <div>
          <BodyDetailsPrompt />
          <BackupReminder />
          {followUp ? (
            <Card className="mb-4">
              <p className="text-sm text-muted">{nextDay ? "The day after" : "After your last session"}</p>
              <h2 className="mt-1 text-xl font-medium">Anything feel off?</h2>
              <p className="mt-2 text-sm text-muted">
                {culprit
                  ? `${culprit.exercise.name} was in that session. That kind of work often feels fine during the set and shows up the next day.`
                  : "It does not have to hurt during a set to count. If something showed up after, the plan can move around it."}
              </p>
              <div className="mt-4 flex gap-2">
                <Button variant="secondary" className="flex-1" onClick={() => dismissCheck(followUp.id)}>
                  Felt fine
                </Button>
                <Button
                  className="flex-1"
                  onClick={() =>
                    openInjuryLog({
                      onset: nextDay ? "next-day" : "later",
                      workoutId: followUp.id,
                      exerciseId: culprit?.exercise.id,
                      region: culprit?.region,
                    })
                  }
                >
                  Something's off
                </Button>
              </div>
            </Card>
          ) : null}
          {hurting.length ? (
            <div className="mb-4">
              <div className="flex flex-wrap gap-2">
                {hurting.map((injury) => (
                  <button
                    key={injury.id}
                    type="button"
                    onClick={() => openInjuryEdit(injury.id)}
                    className="press h-11 rounded-full border border-bad bg-subtle px-3 text-sm"
                  >
                    {injuryTitle(injury)} · {PHASE_LABEL[injury.phase]}
                  </button>
                ))}
              </div>
              {hurting.map((injury) => {
                const warning = painWarning(injury);
                return warning ? (
                  <p key={injury.id} className="mt-2 text-sm text-warn">
                    {injuryTitle(injury)}: {warning}
                  </p>
                ) : null;
              })}
              {injuryLineVisible ? <p className="mt-2 text-sm text-muted">{injuryLine}</p> : null}
            </div>
          ) : null}
          {active ? (
            <Card>
              <p className="text-sm text-muted">{kicker}</p>
              <h2 className="mt-1 text-2xl font-medium">{active.title}</h2>
              <p className="mt-2 text-sm text-muted">{active.reason}</p>
              {active.ride && active.status === "planned" ? (
                <button type="button" className="press h-11 text-sm underline" onClick={liftThroughRide}>
                  {active.ride.effect === "moved" ? "Do legs anyway" : "Use my usual weights"}
                </button>
              ) : null}
              <div className="mt-4 grid grid-cols-3 gap-2">
                <Stat value={String(active.entries.length)} label="Moves" />
                <Stat value={`${minutes}m`} label="About" />
                <Stat value={`${doneCount}/${profile.daysPerWeek}`} label="This week" />
              </div>
              <div className="mt-4 flex gap-2">
                <Button
                  className="flex-1"
                  size="lg"
                  onClick={() => {
                    if (active.status !== "active") startSession();
                    void navigate({ to: "/session" });
                  }}
                >
                  {active.status === "active" ? "Resume" : restDay ? "Train anyway" : "Start session"}
                </Button>
                {active.status === "active" ? (
                  <Button variant="secondary" onClick={() => discardSession()}>
                    Discard
                  </Button>
                ) : (
                  <Button variant="secondary" onClick={() => planSession(true)}>
                    Rebuild
                  </Button>
                )}
              </div>
              <ol className="mt-2 divide-y divide-line">
                {active.entries.map((entry, index) => {
                  const exercise = getExercise(entry.exerciseId);
                  const working = entry.sets.filter((set) => !set.warmup);
                  return (
                    <li key={entry.exerciseId} className="flex items-baseline justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-medium">{exercise?.name ?? "Movement"}</p>
                        <p className="text-sm text-muted">
                          {entry.rehabFor ? `Rehab, ${entry.rehabFor.toLowerCase()}` : exercise ? MUSCLE_LABEL[exercise.primary[0]!] : ""} · {working.length} × {entry.targetReps}
                          {exercise?.metric === "sec" ? " sec" : ""}
                        </p>
                      </div>
                      <span className="text-sm text-faint tabular-nums">{index + 1}</span>
                    </li>
                  );
                })}
              </ol>
            </Card>
          ) : (
            <Card>
              <h2 className="text-xl font-medium">Building a session</h2>
              <p className="mt-2 text-sm text-muted">Picking movements for your equipment and recovery.</p>
            </Card>
          )}

          {last ? (
            <Section
              title="Last session"
              action={
                <Link to="/history" className="text-sm text-muted">
                  History
                </Link>
              }
            >
              <Link
                to="/history/$workoutId"
                params={{ workoutId: last.id }}
                className="press flex items-center justify-between rounded-3xl bg-elevated p-4 shadow-ring"
              >
                <div>
                  <p className="font-medium">{last.title}</p>
                  <p className="text-sm text-muted">{last.finishedAt ? format(new Date(last.finishedAt), "EEEE, MMM d") : ""}</p>
                </div>
                <span className="text-sm text-muted">{last.prs.length ? `${last.prs.length} PR` : "Logged"}</span>
              </Link>
            </Section>
          ) : null}
        </div>

        <div>
          <ScheduleCard />
          <div className="mt-4">
          <Card>
            <div className="flex items-baseline justify-between">
              <h2 className="font-medium">Recovery</h2>
              <p className="text-sm tabular-nums">
                <span className={overall >= 55 ? "text-good" : overall >= 35 ? "text-warn" : "text-bad"}>{overall}</span>
                <span className="text-muted"> {readinessLabel(overall)}</span>
              </p>
            </div>
            <p className="mt-1 text-sm text-muted">{freshnessNote(fresh, history.length + cardio.length)}</p>
            <ul className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3">
              {MUSCLE_ORDER.map((muscle) => (
                <li key={muscle}>
                  <div className="flex items-baseline justify-between text-sm">
                    <span>{MUSCLE_LABEL[muscle]}</span>
                    <span className="tabular-nums text-muted">{fresh[muscle]}</span>
                  </div>
                  <div className="mt-1 h-1.5 rounded-full bg-subtle">
                    <div className="h-full rounded-full bg-accent" style={{ width: `${fresh[muscle]}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          </Card>
          </div>

          <Section
            title="Rides and classes this week"
            action={
              <button type="button" className="press text-sm text-fg" onClick={() => openCardio()}>
                Log a workout
              </button>
            }
          >
            {week.count ? (
              <div className="grid grid-cols-3 gap-2">
                <Stat value={String(week.count)} label="Workouts" />
                <Stat value={String(week.minutes)} label="Minutes" />
                <Stat value={week.calories ? week.calories.toLocaleString("en-US") : "0"} label={week.missingCalories ? "Calories logged" : "Calories"} />
              </div>
            ) : (
              <p className="text-sm text-muted">Nothing yet. Log a class by photo or by hand and its muscles count toward recovery.</p>
            )}
            <CardioGoalCard />
            {recentCardio.length ? (
              <ul className="mt-2 divide-y divide-line">
                {recentCardio.map((log) => (
                  <li key={log.id}>
                    <button type="button" className="flex w-full items-baseline justify-between gap-3 py-3 text-left" onClick={() => openCardio(log.id)}>
                      <span className="min-w-0">
                        <span className="block truncate font-medium">{cardioTitle(log)}</span>
                        <span className="text-sm text-muted">{format(new Date(log.at), "EEE, MMM d")}</span>
                      </span>
                      <span className="shrink-0 text-sm text-muted tabular-nums">
                        {cardioDetails(log).split(" · ").slice(0, 2).join(" · ")}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </Section>

          <Section title="This week">
            <div className="grid grid-cols-7 gap-1">
              {WEEK_DISPLAY.map((day, index) => {
                const date = addDays(weekStart, index);
                const advice = plan?.days.find((item) => item.date === format(date, "yyyy-MM-dd"));
                const trained = history.some((workout) => workout.finishedAt && isSameDay(new Date(workout.finishedAt), date));
                const rode = cardio.some((log) => isSameDay(new Date(log.at), date));
                const scheduled = advice ? advice.kind === "train" || advice.kind === "done" : profile.trainingDays.includes(day.day);
                const blocked = advice?.kind === "blocked";
                const today = isSameDay(date, now);
                return (
                  <div key={day.name} className="text-center" title={advice?.reason ?? day.name}>
                    <div className={cn("text-xs", today ? "text-good" : "text-faint")}>{day.short}</div>
                    <div
                      className={cn(
                        "mx-auto mt-2 grid size-8 place-items-center rounded-full text-xs tabular-nums",
                        trained ? "bg-accent text-accent-fg" : scheduled ? "bg-subtle text-muted" : blocked ? "text-warn" : "text-faint",
                        today && !trained ? "shadow-ring" : "",
                      )}
                    >
                      {format(date, "d")}
                    </div>
                    <div className={cn("mx-auto mt-1 size-1.5 rounded-full", rode ? "bg-good" : "bg-transparent")} title={rode ? "Ride or class" : undefined} />
                  </div>
                );
              })}
            </div>
          </Section>
        </div>
      </div>
    </div>
  );
}
