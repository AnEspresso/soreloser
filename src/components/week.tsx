import { useState } from "react";
import { cardioGoal, CARDIO_GOALS, cardioWeek, DEFAULT_CARDIO_GOAL } from "@/lib/fitness/rides";
import { useFitness } from "@/lib/fitness/store";
import { MUSCLE_LABEL } from "@/lib/fitness/types";
import { formatSets, mostBehind, muscleWeek, SET_SOURCE, SET_TARGET, targetNote } from "@/lib/fitness/weekly";
import { cn } from "@/lib/utils";
import { Card, Chip } from "./ui";

function Bar({ value, goal, className }: { value: number; goal: number; className?: string }) {
  const share = Math.min(100, goal > 0 ? (value / goal) * 100 : 0);
  return (
    <div className={cn("h-1.5 overflow-hidden rounded-full bg-subtle", className)}>
      <div className={cn("h-full rounded-full", share >= 100 ? "bg-good" : "bg-accent")} style={{ width: `${share}%` }} />
    </div>
  );
}

/** Each muscle's hard sets this week against the target, with class minutes listed beside them and never added in. */
export function MuscleWeekCard() {
  const profile = useFitness((state) => state.profile);
  const history = useFitness((state) => state.history);
  const cardio = useFitness((state) => state.cardio);
  const injuries = useFitness((state) => state.injuries);
  if (!profile) return null;
  const target = SET_TARGET[profile.goal];
  const rows = muscleWeek(history, cardio, injuries, new Date());
  const behind = mostBehind(rows, target);
  const started = rows.some((row) => row.sets > 0);
  const names = behind.slice(0, 2).map((muscle) => MUSCLE_LABEL[muscle].toLowerCase());
  const headline = !started
    ? "No sets logged yet this week."
    : behind.length === 0
      ? "Every muscle has reached its target."
      : `${names.join(" and ")} ${names.length > 1 || names[0]!.endsWith("s") ? "have" : "has"} the fewest sets so far.`;
  return (
    <Card>
      <p className="text-sm">{headline.charAt(0).toUpperCase() + headline.slice(1)}</p>
      <ul className="mt-4 grid grid-cols-2 gap-x-5 gap-y-4">
        {rows.map((row) => (
          <li key={row.muscle}>
            <div className="flex items-baseline justify-between gap-2 text-sm">
              <span>{MUSCLE_LABEL[row.muscle]}</span>
              <span className="tabular-nums text-muted">
                <span className="text-fg">{formatSets(row.sets)}</span> of {target}
              </span>
            </div>
            <Bar value={row.sets} goal={target} className="mt-1" />
            <p className="mt-1 min-h-4 text-xs text-muted">{[row.resting && "Resting, hurt", row.classMinutes > 0 && `+ ${row.classMinutes} class min`].filter(Boolean).join(" · ")}</p>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">
        {targetNote(profile.goal)} Based on{" "}
        <a className="underline" href={SET_SOURCE.url} target="_blank" rel="noreferrer">
          2026 guidance
        </a>{" "}
        from the {SET_SOURCE.org}. A lift counts half for the muscles that only help. Class minutes stay separate, because riding and lifting don't build muscle the same way.
      </p>
    </Card>
  );
}

/** The week's cardio minutes, easy and hard, against the goal this person picked. */
export function CardioGoalCard() {
  const cardio = useFitness((state) => state.cardio);
  const total = useFitness((state) => state.profile?.cardioGoal ?? DEFAULT_CARDIO_GOAL);
  const updateProfile = useFitness((state) => state.updateProfile);
  const [open, setOpen] = useState(false);
  const goal = cardioGoal(total);
  const week = cardioWeek(cardio, new Date());
  const rows = [
    { label: "Easy", value: week.easy, goal: goal.easy },
    { label: "Hard", value: week.hard, goal: goal.hard },
  ];
  return (
    <Card className="mt-2">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="font-medium">Cardio minutes</h3>
        <p className="text-sm tabular-nums">
          <span className={week.counted >= total ? "text-good" : undefined}>{week.counted}</span>
          <span className="text-muted"> of {total}</span>
        </p>
      </div>
      <Bar value={week.counted} goal={total} className="mt-2 h-2" />
      <div className="mt-3 grid grid-cols-2 gap-4">
        {rows.map((row) => (
          <div key={row.label}>
            <div className="flex items-baseline justify-between text-sm">
              <span>{row.label}</span>
              <span className="tabular-nums text-muted">
                {row.value} of {row.goal}
              </span>
            </div>
            <Bar value={row.value} goal={row.goal} className="mt-1" />
          </div>
        ))}
      </div>
      <p className="mt-3 text-sm text-muted">Hard minutes count double. Any mix that reaches {total} is enough.</p>
      <button type="button" className="press h-11 text-sm text-muted underline" aria-expanded={open} onClick={() => setOpen((value) => !value)}>
        {open ? "Close" : "Change the goal"}
      </button>
      {open ? (
        <>
          <div className="grid grid-cols-4 gap-2">
            {CARDIO_GOALS.map((value) => (
              <Chip key={value} className="w-full" selected={total === value} onClick={() => updateProfile({ cardioGoal: value })}>
                {value}
              </Chip>
            ))}
          </div>
          <p className="mt-3 text-sm text-muted">
            U.S. guidelines for adults are 150 to 300 a week, and some is better than none.{" "}
            <a className="underline" href="https://www.cdc.gov/physical-activity-basics/guidelines/adults.html" target="_blank" rel="noreferrer">
              CDC
            </a>
            . The split between easy and hard is this app's suggestion.
          </p>
        </>
      ) : null}
    </Card>
  );
}
