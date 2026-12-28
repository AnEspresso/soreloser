import { format } from "date-fns";
import { useState } from "react";
import { APP_NAME } from "@/app";
import { getExercise } from "@/lib/fitness/catalog";
import { defaultTrainingDays, preset, SELECTABLE_GEAR, SELECTABLE_KITS } from "@/lib/fitness/engine";
import { activeInjuries, injuryTitle, ONSET_LABEL, PHASE_LABEL, type Phase } from "@/lib/fitness/injuries";
import { painWarning } from "@/lib/fitness/rehab";
import { useFitness } from "@/lib/fitness/store";
import {
  GEAR_LABEL,
  GOAL_LABEL,
  KIT_LABEL,
  LEVEL_LABEL,
  SPLIT_LABEL,
  type Gear,
  type Goal,
  type Kit,
  type Level,
  type Split,
  type Units,
} from "@/lib/fitness/types";
import { BackupSection, EraseSection } from "./backup";
import { Confirm, DayPicker, Section } from "./bits";
import { BodyDetailsForm } from "./body-details";
import { PeopleSwitch } from "./people";
import { WorkHoursSection } from "./schedule-panel";
import { Button, Card, Chip, TextInput } from "./ui";

export function YouView() {
  const profile = useFitness((state) => state.profile);
  const personId = useFitness((state) => state.personId);
  const updateProfile = useFitness((state) => state.updateProfile);
  const injuries = useFitness((state) => state.injuries);
  const openInjuryLog = useFitness((state) => state.openInjuryLog);
  const openInjuryEdit = useFitness((state) => state.openInjuryEdit);
  const updateInjury = useFitness((state) => state.updateInjury);
  const [clearId, setClearId] = useState<string | null>(null);

  if (!profile) return null;

  return (
    <div className="rise">
      <header className="flex items-start justify-between gap-3 pt-6">
        <div>
          <h1 className="text-3xl font-medium">You</h1>
          <p className="mt-1 max-w-xl text-sm text-muted">
            {APP_NAME} plans the session, remembers the loads, and keeps the log on this device. Tap the circle to add or change people.
          </p>
        </div>
        <PeopleSwitch />
      </header>

      <Section title="Name">
        <TextInput
          value={profile.name}
          maxLength={24}
          placeholder="Optional"
          aria-label="Name"
          onChange={(event) => updateProfile({ name: event.target.value })}
        />
      </Section>

      <Section title="Body">
        <p className="mb-3 text-sm text-muted">Used only for the weight of a lift you haven't logged yet. After that, the app goes by what you lifted.</p>
        <BodyDetailsForm key={`${personId}:${profile.sex}:${profile.heightIn}:${profile.bodyWeightLb}`} profile={profile} />
      </Section>

      <Section title="Goal">
        <div className="grid grid-cols-2 gap-2">
          {(Object.keys(GOAL_LABEL) as Goal[]).map((goal) => (
            <Chip key={goal} selected={profile.goal === goal} onClick={() => updateProfile({ goal })}>
              {GOAL_LABEL[goal]}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Experience">
        <div className="grid gap-2 sm:grid-cols-3">
          {(Object.keys(LEVEL_LABEL) as Level[]).map((level) => (
            <Chip key={level} selected={profile.level === level} onClick={() => updateProfile({ level })}>
              {LEVEL_LABEL[level]}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Schedule">
        <p className="mb-2 text-sm text-muted">Days</p>
        <div className="grid grid-cols-5 gap-2">
          {[2, 3, 4, 5, 6].map((days) => (
            <Chip
              key={days}
              className="w-full"
              selected={profile.daysPerWeek === days}
              onClick={() => updateProfile({ daysPerWeek: days, trainingDays: defaultTrainingDays(days) })}
            >
              {days}
            </Chip>
          ))}
        </div>
        <div className="mt-3">
          <DayPicker
            selected={profile.trainingDays}
            onToggle={(day) => {
              const has = profile.trainingDays.includes(day);
              const trainingDays = has ? profile.trainingDays.filter((item) => item !== day) : [...profile.trainingDays, day];
              if (!trainingDays.length) return;
              updateProfile({ trainingDays, daysPerWeek: Math.min(6, Math.max(2, trainingDays.length)) });
            }}
          />
        </div>
        <p className="mt-4 mb-2 text-sm text-muted">Minutes</p>
        <div className="grid grid-cols-5 gap-2">
          {[30, 45, 60, 75, 90].map((minutes) => (
            <Chip key={minutes} className="w-full" selected={profile.minutes === minutes} onClick={() => updateProfile({ minutes })}>
              {minutes}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Work hours">
        <p className="mb-1 text-sm text-muted">
          The hours you work, the commute, and anything in the way decide which days a session actually fits.
        </p>
        <WorkHoursSection />
      </Section>

      <Section title="Split">
        <div className="grid gap-2 sm:grid-cols-2">
          {(Object.keys(SPLIT_LABEL) as Split[]).map((split) => (
            <Chip key={split} selected={profile.split === split} onClick={() => updateProfile({ split })}>
              {SPLIT_LABEL[split]}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Equipment">
        <div className="mb-3 flex flex-wrap gap-2">
          {(
            [
              ["gym", "Full gym"],
              ["home", "Home gym"],
              ["dumbbells", "Dumbbells"],
              ["bodyweight", "Bodyweight"],
            ] as const
          ).map(([id, label]) => (
            <Chip key={id} onClick={() => updateProfile(preset(id))}>
              {label}
            </Chip>
          ))}
        </div>
        <div className="flex flex-wrap gap-2">
          {SELECTABLE_KITS.map((kit) => (
            <Chip
              key={kit}
              selected={profile.equipment.includes(kit)}
              onClick={() => updateProfile({ equipment: toggle(profile.equipment, kit) })}
            >
              {KIT_LABEL[kit]}
            </Chip>
          ))}
          {SELECTABLE_GEAR.map((gear) => (
            <Chip key={gear} selected={profile.gear.includes(gear)} onClick={() => updateProfile({ gear: toggle(profile.gear, gear) })}>
              {GEAR_LABEL[gear]}
            </Chip>
          ))}
        </div>
      </Section>

      <Section title="Units">
        <div className="grid grid-cols-2 gap-2">
          {(["lb", "kg"] as Units[]).map((units) => (
            <Chip key={units} selected={profile.units === units} onClick={() => updateProfile({ units })}>
              {units}
            </Chip>
          ))}
        </div>
      </Section>

      <Section
        title="Injuries"
        action={
          <button type="button" className="press text-sm text-muted" onClick={() => openInjuryLog()}>
            Log
          </button>
        }
      >
        {activeInjuries(injuries).length === 0 ? (
          <Card>
            <h2 className="font-medium">Nothing logged</h2>
            <p className="mt-2 text-sm text-muted">
              A knee can feel normal during a set and hurt the next morning. Log a joint or a pulled muscle when you notice it. The plan works around it and adds rehab moves.
            </p>
            <Button className="mt-4" onClick={() => openInjuryLog({ onset: "next-day", region: "knee" })}>
              Log an injury
            </Button>
          </Card>
        ) : (
          <div className="space-y-3">
            {activeInjuries(injuries).map((injury) => {
              const name = injury.suspectExerciseId ? getExercise(injury.suspectExerciseId)?.name : undefined;
              return (
                <Card key={injury.id}>
                  <button type="button" className="w-full text-left" onClick={() => openInjuryEdit(injury.id)}>
                    <div className="flex items-baseline justify-between gap-3">
                      <h2 className="font-medium">{injuryTitle(injury)}</h2>
                      <span className="text-sm text-muted tabular-nums">Pain {injury.pain}</span>
                    </div>
                    <p className="mt-1 text-sm text-muted">
                      {ONSET_LABEL[injury.onset]} · {format(new Date(injury.noticedAt), "MMM d")}
                      {name ? ` · ${name}` : ""}
                    </p>
                    {injury.note ? <p className="mt-2 text-sm">{injury.note}</p> : null}
                    {injury.rehab === false ? <p className="mt-2 text-sm text-muted">Rehab moves are off.</p> : null}
                    {painWarning(injury) ? <p className="mt-2 text-sm text-warn">{painWarning(injury)}</p> : null}
                  </button>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {(["out", "careful", "test"] as Phase[]).map((phase) => (
                      <Chip key={phase} selected={injury.phase === phase} onClick={() => updateInjury(injury.id, { phase })}>
                        {PHASE_LABEL[phase]}
                      </Chip>
                    ))}
                  </div>
                  <Button variant="ghost" className="mt-2 w-full" onClick={() => setClearId(injury.id)}>
                    Mark clear
                  </Button>
                </Card>
              );
            })}
          </div>
        )}
        {injuries.some((injury) => injury.phase === "clear") ? (
          <ul className="mt-3 space-y-1 text-sm text-faint">
            {injuries
              .filter((injury) => injury.phase === "clear")
              .slice(-3)
              .reverse()
              .map((injury) => (
                <li key={injury.id}>Cleared · {injuryTitle(injury)}</li>
              ))}
          </ul>
        ) : null}
      </Section>

      <BackupSection />

      <Section title="This log">
        <EraseSection />
        <p className="mt-4 text-sm text-faint">
          {APP_NAME} is a training log, not medical advice. Stop if something hurts and get a coach or clinician for pain.
        </p>
      </Section>

      <Confirm
        open={clearId != null}
        onOpenChange={(open) => {
          if (!open) setClearId(null);
        }}
        title="Clear this injury?"
        body="The movement goes back into the normal rotation. The note stays in your log."
        confirm="Clear"
        onConfirm={() => {
          if (clearId) useFitness.getState().clearInjury(clearId);
          setClearId(null);
        }}
      />
    </div>
  );
}

function toggle<T extends Kit | Gear>(list: T[], item: T): T[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}
