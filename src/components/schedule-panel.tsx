import { addDays, startOfWeek } from "date-fns";
import { useState } from "react";
import {
  dayKey,
  formatMin,
  parseDayKey,
  type TrainWindow,
  type TrainingPlan,
} from "@/lib/fitness/schedule";
import { useFitness } from "@/lib/fitness/store";
import { useTrainingPlan } from "@/lib/fitness/use-plan";
import type { Profile } from "@/lib/fitness/types";
import { cn } from "@/lib/utils";
import { DayPicker } from "./bits";
import { Button, Card, Chip, SelectInput, TextInput } from "./ui";

const PREFERENCES: { id: TrainWindow; label: string }[] = [
  { id: "before", label: "Before work" },
  { id: "lunch", label: "Lunch" },
  { id: "after", label: "After work" },
  { id: "open", label: "Whenever it's free" },
];

const KIND_LABEL = { train: "Train", rest: "Rest", done: "Done", blocked: "Busy" } as const;

export function ScheduleCard() {
  const plan = useTrainingPlan();
  const profile = useFitness((state) => state.profile);
  const updateProfile = useFitness((state) => state.updateProfile);
  if (!plan || !profile || !plan.days.length) return null;
  const next = plan.next;
  const pattern = suggestedPattern(plan, profile);
  const headline = next
    ? `${parseDayKey(next.date).toLocaleDateString("en-US", { weekday: "long" })}${next.startMin == null ? "" : ` · ${formatMin(next.startMin)}`}`
    : "Week is covered";

  return (
    <Card>
      <p className="text-sm text-muted">When to train</p>
      <h2 className="mt-1 text-2xl font-medium">{headline}</h2>
      <p className="mt-2 text-sm text-muted">{next?.reason ?? plan.summary}</p>
      <div className="mt-4 grid grid-cols-7 gap-1">
        {plan.days.slice(0, 7).map((day) => {
          const date = parseDayKey(day.date);
          return (
            <div key={day.date} className="text-center" title={day.reason}>
              <div className="text-xs text-faint">{date.toLocaleDateString("en-US", { weekday: "narrow" })}</div>
              <div
                className={cn(
                  "mx-auto mt-2 grid size-8 place-items-center rounded-full text-xs tabular-nums",
                  day.kind === "train" && "bg-accent text-accent-fg",
                  day.kind === "done" && "bg-subtle text-fg",
                  day.kind === "blocked" && "bg-subtle text-warn",
                  day.kind === "rest" && "text-faint",
                )}
              >
                {date.getDate()}
              </div>
              <div className={cn("mt-1 text-xs", day.kind === "blocked" ? "text-warn" : "text-muted")}>{KIND_LABEL[day.kind]}</div>
            </div>
          );
        })}
      </div>
      <p className="mt-3 text-sm text-muted">{plan.summary}</p>
      {pattern ? (
        <Button
          variant="secondary"
          className="mt-3 w-full"
          onClick={() => updateProfile({ trainingDays: pattern, daysPerWeek: Math.min(6, Math.max(2, pattern.length)) })}
        >
          Use these days
        </Button>
      ) : null}
      <details className="mt-3">
        <summary className="flex h-11 items-center text-sm font-medium">Work hours and conflicts</summary>
        <WorkHoursForm />
      </details>
    </Card>
  );
}

export function WorkHoursSection() {
  return (
    <div id="work-hours">
      <WorkHoursForm />
    </div>
  );
}

function WorkHoursForm() {
  const schedule = useFitness((state) => state.schedule);
  const holds = useFitness((state) => state.holds);
  const updateSchedule = useFitness((state) => state.updateSchedule);
  const addHold = useFitness((state) => state.addHold);
  const removeHold = useFitness((state) => state.removeHold);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(() => dayKey(addDays(new Date(), 1)));
  const [start, setStart] = useState(15 * 60);
  const [end, setEnd] = useState(16 * 60);
  const [holdNote, setHoldNote] = useState("");

  return (
    <div className="mt-3">
      <p className="text-sm text-muted">Work days</p>
      <div className="mt-2">
        <DayPicker
          selected={schedule.workDays}
          onToggle={(day) => {
            const has = schedule.workDays.includes(day);
            updateSchedule({ workDays: has ? schedule.workDays.filter((item) => item !== day) : [...schedule.workDays, day] });
          }}
        />
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <TimeSelect label="Starts" value={schedule.startMin} onChange={(startMin) => updateSchedule({ startMin })} />
        <TimeSelect label="Ends" value={schedule.endMin} onChange={(endMin) => updateSchedule({ endMin })} />
      </div>
      <p className="mt-3 mb-2 text-sm text-muted">Commute, each way</p>
      <div className="grid grid-cols-5 gap-2">
        {[0, 15, 30, 45, 60].map((minutes) => (
          <Chip key={minutes} className="w-full" selected={schedule.commuteMin === minutes} onClick={() => updateSchedule({ commuteMin: minutes })}>
            {minutes}
          </Chip>
        ))}
      </div>
      <p className="mt-3 mb-2 text-sm text-muted">Best window</p>
      <div className="grid gap-2 sm:grid-cols-2">
        {PREFERENCES.map((item) => (
          <Chip key={item.id} selected={schedule.preference === item.id} onClick={() => updateSchedule({ preference: item.id })}>
            {item.label}
          </Chip>
        ))}
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <TimeSelect label="Lunch at" value={schedule.lunchStartMin} onChange={(lunchStartMin) => updateSchedule({ lunchStartMin })} />
        <div>
          <p className="mb-1 text-xs text-muted">Lunch minutes</p>
          <SelectInput aria-label="Lunch minutes" value={String(schedule.lunchMin)} onChange={(event) => updateSchedule({ lunchMin: Number(event.target.value) })}>
            {[30, 45, 60, 90].map((minutes) => (
              <option key={minutes} value={minutes}>
                {minutes}
              </option>
            ))}
          </SelectInput>
        </div>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2">
        <TimeSelect label="Earliest" value={schedule.earliestMin} from={5 * 60} to={12 * 60} onChange={(earliestMin) => updateSchedule({ earliestMin })} />
        <TimeSelect label="Latest start" value={schedule.latestStartMin} from={12 * 60} to={22 * 60} onChange={(latestStartMin) => updateSchedule({ latestStartMin })} />
      </div>

      <p className="mt-4 mb-2 text-sm text-muted">Anything in the way</p>
      {holds.length ? (
        <ul className="divide-y divide-line">
          {holds.map((hold) => {
            const when = new Date(hold.start);
            return (
              <li key={hold.id} className="flex items-center justify-between gap-3 py-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{hold.title}</p>
                  <p className="text-sm text-muted">
                    {when.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" })} · {formatMin(when.getHours() * 60 + when.getMinutes())}
                  </p>
                </div>
                <Button variant="ghost" onClick={() => removeHold(hold.id)}>
                  Remove
                </Button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-faint">A dentist visit or a late dinner. It blocks that window like a meeting.</p>
      )}
      <div className="mt-3 grid gap-2">
        <TextInput aria-label="Conflict" placeholder="Dentist" value={title} maxLength={40} onChange={(event) => setTitle(event.target.value)} />
        <div className="grid gap-2">
          <TextInput aria-label="Conflict date" type="date" value={date} onChange={(event) => setDate(event.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <SelectInput aria-label="Conflict starts" value={String(start)} onChange={(event) => setStart(Number(event.target.value))}>
              {timeOptions(6 * 60, 22 * 60).map((minutes) => (
                <option key={minutes} value={minutes}>
                  {formatMin(minutes)}
                </option>
              ))}
            </SelectInput>
            <SelectInput aria-label="Conflict ends" value={String(end)} onChange={(event) => setEnd(Number(event.target.value))}>
              {timeOptions(6 * 60, 23 * 60).map((minutes) => (
                <option key={minutes} value={minutes}>
                  {formatMin(minutes)}
                </option>
              ))}
            </SelectInput>
          </div>
        </div>
        <Button
          variant="secondary"
          onClick={() => {
            if (!date || end <= start) {
              setHoldNote("The end has to be after the start.");
              return;
            }
            const [year, month, day] = date.split("-").map(Number);
            const startAt = new Date(year || 1970, (month || 1) - 1, day || 1, Math.floor(start / 60), start % 60);
            const endAt = new Date(year || 1970, (month || 1) - 1, day || 1, Math.floor(end / 60), end % 60);
            addHold({ title, start: startAt.toISOString(), end: endAt.toISOString() });
            setTitle("");
            setHoldNote("Added.");
          }}
        >
          Add conflict
        </Button>
        {holdNote ? <p className="text-sm text-muted">{holdNote}</p> : null}
      </div>
    </div>
  );
}

function TimeSelect({
  label,
  value,
  onChange,
  from = 5 * 60,
  to = 22 * 60,
}: {
  label: string;
  value: number;
  onChange: (minutes: number) => void;
  from?: number;
  to?: number;
}) {
  const options = timeOptions(from, to);
  const selected = options.includes(value) ? value : options[0];
  return (
    <div>
      <p className="mb-1 text-xs text-muted">{label}</p>
      <SelectInput aria-label={label} value={String(selected)} onChange={(event) => onChange(Number(event.target.value))}>
        {options.map((minutes) => (
          <option key={minutes} value={minutes}>
            {formatMin(minutes)}
          </option>
        ))}
      </SelectInput>
    </div>
  );
}

function timeOptions(from: number, to: number): number[] {
  const options: number[] = [];
  for (let minutes = from; minutes <= to; minutes += 30) options.push(minutes);
  return options;
}

function suggestedPattern(plan: TrainingPlan, profile: Profile): number[] | null {
  const today = new Date();
  const nextWeek = addDays(startOfWeek(today, { weekStartsOn: 1 }), 7);
  const days = plan.days.filter((day) => {
    const date = parseDayKey(day.date);
    return day.kind === "train" && date >= nextWeek && date < addDays(nextWeek, 7);
  });
  if (days.length < 2 || days.length > 6) return null;
  const pattern = [...new Set(days.map((day) => day.day))];
  const current = [...profile.trainingDays].sort((a, b) => a - b);
  const next = [...pattern].sort((a, b) => a - b);
  if (current.length === next.length && current.every((day, index) => day === next[index])) return null;
  return next;
}
