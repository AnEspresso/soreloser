import { Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { calorieWeeks, cardioThisWeek } from "@/lib/fitness/cardio";
import { getExercise } from "@/lib/fitness/catalog";
import { chartWeeks, e1rmSeries, formatWeight, fromDisplay, sessionsThisWeek, weekStreak } from "@/lib/fitness/engine";
import { useFitness } from "@/lib/fitness/store";
import { Section, Stat } from "./bits";
import { Button, Card, TextInput } from "./ui";
import { MuscleWeekCard } from "./week";

export function ProgressView() {
  const profile = useFitness((state) => state.profile);
  const history = useFitness((state) => state.history);
  const cardio = useFitness((state) => state.cardio);
  const openCardio = useFitness((state) => state.openCardio);
  const bodyLog = useFitness((state) => state.bodyLog);
  const logBody = useFitness((state) => state.logBody);
  const [weeks, setWeeks] = useState(8);
  const [weight, setWeight] = useState("");
  const [Volume, setVolume] = useState<typeof import("./charts").VolumeChart | null>(null);
  const [Lift, setLift] = useState<typeof import("./charts").LiftChart | null>(null);

  useEffect(() => {
    void import("./charts").then((mod) => {
      setVolume(() => mod.VolumeChart);
      setLift(() => mod.LiftChart);
    });
  }, []);

  if (!profile) return null;
  const now = new Date();
  const data = chartWeeks(history, profile.units, weeks, now);
  const calories = calorieWeeks(cardio, weeks, now);
  const week = cardioThisWeek(cardio, now);
  const hasVolume = data.some((row) => row.volume > 0);
  const lifts = [...new Set(history.flatMap((workout) => workout.entries.map((entry) => entry.exerciseId)))];
  const ranked = lifts
    .map((id) => {
      const series = e1rmSeries(history, id, profile.units, profile.bodyWeightLb);
      return { id, series };
    })
    .filter((item) => item.series.length)
    .sort((a, b) => b.series.length - a.series.length)
    .slice(0, 4);
  const bodyPoints = bodyLog.map((entry) => ({
    label: new Date(entry.at).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    e1rm: Math.round(profile.units === "kg" ? entry.weightLb * 0.45359237 : entry.weightLb),
  }));

  return (
    <div className="rise">
      <header className="flex items-end justify-between pt-6">
        <div>
          <h1 className="text-3xl font-medium">Progress</h1>
          <p className="mt-1 text-sm text-muted">Sets, volume, cardio, strength, and body weight.</p>
        </div>
        <Link to="/history" className="text-sm text-muted">
          History
        </Link>
      </header>
      <div className="mt-5 grid grid-cols-3 gap-2">
        <Stat value={String(sessionsThisWeek(history, now))} label="This week" />
        <Stat value={String(weekStreak(history, profile.daysPerWeek, now))} label="Week streak" />
        <Stat value={String(history.length)} label="Sessions" />
      </div>

      <Section title="Sets this week">
        <MuscleWeekCard />
      </Section>

      <Section
        title="Weekly volume"
        action={
          <div className="flex gap-2">
            {[8, 12].map((value) => (
              <button key={value} type="button" className={value === weeks ? "text-sm text-fg" : "text-sm text-faint"} onClick={() => setWeeks(value)}>
                {value}w
              </button>
            ))}
          </div>
        }
      >
        <Card>
          {hasVolume && Volume ? <Volume data={data} /> : <p className="text-sm text-muted">Finish a session to start the chart. Volume counts working sets only.</p>}
        </Card>
      </Section>

      <Section
        title="Ride and class calories by week"
        action={
          <button type="button" className="press text-sm text-fg" onClick={() => openCardio()}>
            Log a workout
          </button>
        }
      >
        <Card>
          {calories.some((row) => row.volume > 0) && Volume ? <Volume data={calories} name="Calories" /> : null}
          <p className="text-sm text-muted">
            {cardio.length === 0
              ? "Log a ride or class to start this chart. Calories are the ones you log, and lifting isn't counted."
              : `This week: ${week.calories.toLocaleString("en-US")} calories in ${week.minutes} minutes.${week.missingCalories ? ` ${week.missingCalories} logged without calories.` : ""}`}
          </p>
        </Card>
      </Section>

      <Section title="Main lifts">
        {ranked.length ? (
          <div className="grid gap-3 md:grid-cols-2">
            {ranked.map((item) => {
              const exercise = getExercise(item.id);
              const latest = item.series[item.series.length - 1]?.e1rm;
              const first = item.series[0]?.e1rm;
              const delta = latest != null && first != null ? latest - first : 0;
              return (
                <Link key={item.id} to="/library/$exerciseId" params={{ exerciseId: item.id }} className="rounded-3xl bg-elevated p-4 shadow-ring">
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="font-medium">{exercise?.name ?? "Movement"}</h3>
                    <span className="tabular-nums">{latest} {profile.units}</span>
                  </div>
                  <p className="text-sm text-muted">{delta === 0 ? "Holding steady" : `${delta > 0 ? "+" : ""}${delta} ${profile.units} est. 1RM`}</p>
                  {item.series.length >= 2 && Lift ? <Lift data={item.series} /> : null}
                </Link>
              );
            })}
          </div>
        ) : (
          <p className="text-sm text-muted">Compound lifts show up here after you log them with weight.</p>
        )}
      </Section>

      <Section title="Body weight">
        <Card>
          <p className="text-sm text-muted">
            {profile.bodyWeightLb
              ? `Latest ${formatWeight(profile.bodyWeightLb, profile.units)} ${profile.units}. Used for first weights and body-weight lifts.`
              : "Optional. It helps pick the weight for lifts you haven't logged yet."}
          </p>
          {bodyPoints.length >= 2 && Lift ? <div className="mt-3"><Lift data={bodyPoints} /></div> : null}
          <form
            className="mt-4 flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const value = Number(weight);
              if (!Number.isFinite(value) || value <= 0) return;
              logBody(fromDisplay(value, profile.units));
              setWeight("");
            }}
          >
            <TextInput
              inputMode="decimal"
              placeholder={profile.units}
              value={weight}
              onChange={(event) => setWeight(event.target.value)}
              aria-label="Body weight"
            />
            <Button type="submit">Log</Button>
          </form>
        </Card>
      </Section>
    </div>
  );
}
