import { useState } from "react";
import { APP_NAME } from "@/app";
import { defaultTrainingDays, preset, SELECTABLE_GEAR, SELECTABLE_KITS } from "@/lib/fitness/engine";
import { format } from "date-fns";
import { useFitness } from "@/lib/fitness/store";
import {
  GEAR_LABEL,
  GOAL_LABEL,
  KIT_LABEL,
  LEVEL_LABEL,
  SPLIT_LABEL,
  type Goal,
  type Level,
  type Profile,
  type Split,
} from "@/lib/fitness/types";
import { cn } from "@/lib/utils";
import { useCopies, useImport } from "./backup";
import { DayPicker } from "./bits";
import { BodyFields } from "./body-details";
import { personName, useSwitch } from "./people";
import { Button, Chip, TextInput } from "./ui";

const goals: { id: Goal; body: string }[] = [
  { id: "strength", body: "Heavier loads, fewer reps, longer rests." },
  { id: "hypertrophy", body: "More volume, moderate reps, steady progression." },
  { id: "fitness", body: "Efficient sessions you can recover from." },
  { id: "athletic", body: "Compounds first, quicker rests, crisp reps." },
];

const levels: { id: Level; body: string }[] = [
  { id: "beginner", body: "New to the lifts, or coming back after a long break." },
  { id: "intermediate", body: "Training consistently and comfortable with the main patterns." },
  { id: "advanced", body: "Years of training, including the harder variations." },
];

const splits: Split[] = ["auto", "ppl", "upper-lower", "full", "body-part"];

export function Onboarding() {
  const complete = useFitness((state) => state.completeOnboarding);
  const loadSample = useFitness((state) => state.loadSample);
  const people = useFitness((state) => state.people);
  const personId = useFitness((state) => state.personId);
  const removePerson = useFitness((state) => state.removePerson);
  const importer = useImport();
  const copies = useCopies();
  const change = useSwitch();
  const others = people.filter((person) => person.id !== personId);
  const joining = others.length > 0;
  const [step, setStep] = useState(0);
  const [presetName, setPresetName] = useState("gym");
  const [draft, setDraft] = useState<Profile>(() => ({
    name: "",
    goal: "hypertrophy",
    level: "intermediate",
    daysPerWeek: 4,
    minutes: 60,
    split: "auto",
    ...preset("gym"),
    units: "lb",
    trainingDays: defaultTrainingDays(4),
    onboardedAt: new Date().toISOString(),
  }));

  const [untouched] = useState(draft);

  const patch = (next: Partial<Profile>) => setDraft((current) => ({ ...current, ...next }));

  return (
    <div className="rise flex min-h-dvh flex-col pb-36" data-draft={step === 0 && draft === untouched ? undefined : ""}>
      <p className="pt-8 text-sm text-muted">{APP_NAME}</p>
      <h1 className="mt-3 text-3xl font-medium">
        {step === 0 ? (joining ? "Hi. What are you training for?" : "What are you training for?") : step === 1 ? "A bit about you" : step === 2 ? "How does the week look?" : "What can you train with?"}
      </h1>
      <p className="mt-2 text-sm text-muted">Step {step + 1} of 4. {joining ? `Your log stays apart from ${others.map(personName).join(" and ")}'s.` : "Your logs stay on this device. No subscription."}</p>
      {step === 0 && joining ? (
        <button
          type="button"
          className="press mt-2 h-11 self-start text-sm text-muted underline"
          onClick={() => {
            if (change(others[0]!.id)) removePerson(personId);
          }}
        >
          Not now, go back to {personName(others[0])}
        </button>
      ) : null}
      {step === 0 && !joining ? (
        <div className="mt-2">
          <button type="button" className="press h-11 text-sm text-muted underline" onClick={importer.pick}>
            I have a backup file
          </button>
          {copies[0] ? (
            <button type="button" className="press block h-11 text-sm text-muted underline" onClick={() => importer.take(copies[0]!.file)}>
              Bring back the log from {format(new Date(copies[0].file.savedAt), "MMM d")}
            </button>
          ) : null}
          {importer.node}
        </div>
      ) : null}

      {step === 0 ? (
        <div className="mt-6 space-y-6">
          <label className="block">
            <span className="text-sm text-muted">{joining ? "Your name" : "Name, if you want one"}</span>
            <TextInput
              className="mt-2"
              maxLength={24}
              value={draft.name}
              placeholder={joining ? undefined : "Optional"}
              onChange={(event) => patch({ name: event.target.value })}
            />
          </label>
          <div className="grid gap-2">
            {goals.map((goal) => (
              <Choice key={goal.id} selected={draft.goal === goal.id} title={GOAL_LABEL[goal.id]} body={goal.body} onClick={() => patch({ goal: goal.id })} />
            ))}
          </div>
          <div className="grid gap-2">
            {levels.map((level) => (
              <Choice
                key={level.id}
                selected={draft.level === level.id}
                title={LEVEL_LABEL[level.id]}
                body={level.body}
                onClick={() => patch({ level: level.id })}
              />
            ))}
          </div>
        </div>
      ) : null}

      {step === 1 ? (
        <div className="mt-6 space-y-6">
          <p className="text-sm text-muted">
            This only picks the weight for lifts you haven't logged yet. Leave anything blank and those start lighter.
          </p>
          <div>
            <p className="mb-2 text-sm text-muted">Units</p>
            <div className="grid grid-cols-2 gap-2">
              {(["lb", "kg"] as const).map((units) => (
                <Chip key={units} selected={draft.units === units} onClick={() => patch({ units })}>
                  {units}
                </Chip>
              ))}
            </div>
          </div>
          <BodyFields
            key={draft.units}
            value={{ sex: draft.sex, heightIn: draft.heightIn, bodyWeightLb: draft.bodyWeightLb }}
            units={draft.units}
            onChange={patch}
          />
        </div>
      ) : null}

      {step === 2 ? (
        <div className="mt-6 space-y-6">
          <div>
            <p className="mb-2 text-sm text-muted">Days each week</p>
            <div className="grid grid-cols-5 gap-2">
              {[2, 3, 4, 5, 6].map((days) => (
                <Chip
                  key={days}
                  selected={draft.daysPerWeek === days}
                  onClick={() => patch({ daysPerWeek: days, trainingDays: defaultTrainingDays(days) })}
                >
                  {days}
                </Chip>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm text-muted">Usual days</p>
            <DayPicker
              selected={draft.trainingDays}
              onToggle={(day) => {
                const has = draft.trainingDays.includes(day);
                const trainingDays = has ? draft.trainingDays.filter((item) => item !== day) : [...draft.trainingDays, day];
                if (!trainingDays.length) return;
                patch({ trainingDays, daysPerWeek: trainingDays.length });
              }}
            />
          </div>
          <div>
            <p className="mb-2 text-sm text-muted">Session length</p>
            <div className="grid grid-cols-5 gap-2">
              {[30, 45, 60, 75, 90].map((minutes) => (
                <Chip key={minutes} selected={draft.minutes === minutes} onClick={() => patch({ minutes })}>
                  {minutes}
                </Chip>
              ))}
            </div>
          </div>
          <div className="grid gap-2">
            {splits.map((split) => (
              <Choice
                key={split}
                selected={draft.split === split}
                title={SPLIT_LABEL[split]}
                body={
                  split === "auto"
                    ? "Picks from how recovered you are."
                    : split === "body-part"
                      ? "Chest, back, legs, shoulders, arms."
                      : "A fixed rotation, shifted if recovery says so."
                }
                onClick={() => patch({ split })}
              />
            ))}
          </div>
        </div>
      ) : null}

      {step === 3 ? (
        <div className="mt-6 space-y-6">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["gym", "Full gym"],
                ["home", "Home gym"],
                ["dumbbells", "Dumbbells"],
                ["bodyweight", "Bodyweight"],
              ] as const
            ).map(([id, label]) => (
              <Chip
                key={id}
                selected={presetName === id}
                onClick={() => {
                  setPresetName(id);
                  patch(preset(id));
                }}
              >
                {label}
              </Chip>
            ))}
          </div>
          <div>
            <p className="mb-2 text-sm text-muted">Equipment</p>
            <div className="flex flex-wrap gap-2">
              {SELECTABLE_KITS.map((kit) => (
                <Chip
                  key={kit}
                  selected={draft.equipment.includes(kit)}
                  onClick={() => {
                    setPresetName("");
                    patch({ equipment: toggle(draft.equipment, kit) });
                  }}
                >
                  {KIT_LABEL[kit]}
                </Chip>
              ))}
            </div>
            <p className="mt-2 text-sm text-faint">Bodyweight is always available.</p>
          </div>
          <div>
            <p className="mb-2 text-sm text-muted">Stations</p>
            <div className="flex flex-wrap gap-2">
              {SELECTABLE_GEAR.map((gear) => (
                <Chip
                  key={gear}
                  selected={draft.gear.includes(gear)}
                  onClick={() => {
                    setPresetName("");
                    patch({ gear: toggle(draft.gear, gear) });
                  }}
                >
                  {GEAR_LABEL[gear]}
                </Chip>
              ))}
            </div>
          </div>
        </div>
      ) : null}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-bg/95 px-4 py-4 pb-safe">
        <div className="mx-auto max-w-lg">
          <div className="flex gap-2">
            {step > 0 ? (
              <Button variant="secondary" className="flex-1" onClick={() => setStep((value) => value - 1)}>
                Back
              </Button>
            ) : null}
            {step < 3 ? (
              <Button className="flex-1" disabled={joining && !draft.name.trim()} onClick={() => setStep((value) => value + 1)}>
                Continue
              </Button>
            ) : (
              <Button className="flex-1" onClick={() => complete({ ...draft, sex: draft.sex ?? "unsaid" })}>
                Build my first session
              </Button>
            )}
          </div>
          {step === 3 && !joining ? (
            <button type="button" className="press mt-3 h-11 w-full text-sm text-muted" onClick={() => loadSample()}>
              Or explore with eight weeks of sample training
            </button>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Choice({ selected, title, body, onClick }: { selected: boolean; title: string; body: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn("press rounded-2xl p-4 text-left", selected ? "bg-accent text-accent-fg" : "bg-elevated text-fg shadow-ring")}
    >
      <div className="font-medium">{title}</div>
      <div className={cn("mt-1 text-sm", selected ? "text-accent-fg/70" : "text-muted")}>{body}</div>
    </button>
  );
}

function toggle<T>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}
