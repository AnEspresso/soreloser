import { useState } from "react";
import { fromDisplay, formatWeight } from "@/lib/fitness/engine";
import { HEIGHT_RANGE, inRange, WEIGHT_RANGE } from "@/lib/fitness/loads";
import { useFitness, type BodyDetails } from "@/lib/fitness/store";
import type { Profile, Sex, Units } from "@/lib/fitness/types";
import { Button, Card, Chip, TextInput } from "./ui";

const SEXES: [Sex, string][] = [
  ["female", "Female"],
  ["male", "Male"],
  ["unsaid", "Skip"],
];

const CM = 2.54;
const read = (text: string) => (text.trim() ? Number(text.replace(",", ".")) : undefined);

function heightText(inches: number | undefined, units: Units) {
  if (!inches) return { big: "", small: "" };
  if (units === "kg") return { big: String(Math.round(inches * CM)), small: "" };
  const whole = Math.round(inches);
  return { big: String(Math.floor(whole / 12)), small: String(whole % 12) };
}

/** Sex, height and body weight. Hands back only values that make sense, and says when one doesn't. */
export function BodyFields({ value, units, onChange }: { value: BodyDetails; units: Units; onChange: (next: BodyDetails) => void }) {
  const [height, setHeight] = useState(() => heightText(value.heightIn, units));
  const [weight, setWeight] = useState(() => (value.bodyWeightLb ? formatWeight(value.bodyWeightLb, units) : ""));
  const metric = units === "kg";

  const inches = (next: typeof height) => {
    const big = read(next.big);
    if (big === undefined) return undefined;
    return metric ? big / CM : big * 12 + (read(next.small) ?? 0);
  };
  const pounds = (text: string) => {
    const typed = read(text);
    return typed === undefined ? undefined : fromDisplay(typed, units);
  };
  const changeHeight = (next: typeof height) => {
    setHeight(next);
    const heightIn = inches(next);
    onChange({ ...value, heightIn: inRange(heightIn, HEIGHT_RANGE) ? heightIn : undefined });
  };

  const badHeight = inches(height) !== undefined && !inRange(inches(height), HEIGHT_RANGE);
  const badWeight = pounds(weight) !== undefined && !inRange(pounds(weight), WEIGHT_RANGE);

  return (
    <div className="space-y-4">
      <div>
        <p className="mb-2 text-sm text-muted">Sex</p>
        <div className="grid grid-cols-3 gap-2">
          {SEXES.map(([sex, label]) => (
            <Chip key={sex} className="w-full" selected={value.sex === sex} onClick={() => onChange({ ...value, sex })}>
              {label}
            </Chip>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <p className="mb-2 text-sm text-muted">Height, {metric ? "cm" : "ft and in"}</p>
          <div className="flex gap-2">
            <TextInput
              className="min-w-0"
              inputMode={metric ? "decimal" : "numeric"}
              aria-label={metric ? "Height in centimeters" : "Height, feet"}
              value={height.big}
              onChange={(event) => changeHeight({ ...height, big: event.target.value })}
            />
            {metric ? null : (
              <TextInput
                className="min-w-0"
                inputMode="decimal"
                aria-label="Height, inches"
                value={height.small}
                onChange={(event) => changeHeight({ ...height, small: event.target.value })}
              />
            )}
          </div>
        </div>
        <div>
          <p className="mb-2 text-sm text-muted">Weight, {units}</p>
          <TextInput
            inputMode="decimal"
            aria-label="Your body weight"
            value={weight}
            onChange={(event) => {
              setWeight(event.target.value);
              const bodyWeightLb = pounds(event.target.value);
              onChange({ ...value, bodyWeightLb: inRange(bodyWeightLb, WEIGHT_RANGE) ? bodyWeightLb : undefined });
            }}
          />
        </div>
      </div>
      {badHeight || badWeight ? (
        <p className="text-sm text-warn" role="status">
          Check the {badHeight && badWeight ? "height and weight" : badHeight ? "height" : "weight"}. It isn't used until it looks right.
        </p>
      ) : null}
    </div>
  );
}

const pick = (profile: Profile): BodyDetails => ({ sex: profile.sex, heightIn: profile.heightIn, bodyWeightLb: profile.bodyWeightLb });

/** Edits in place and saves once, so half-typed numbers never reach the plan. */
export function BodyDetailsForm({ profile, onSaved }: { profile: Profile; onSaved?: () => void }) {
  const saveBody = useFitness((state) => state.saveBody);
  const [draft, setDraft] = useState(() => pick(profile));
  const same = draft.sex === profile.sex && draft.heightIn === profile.heightIn && draft.bodyWeightLb === profile.bodyWeightLb;
  return (
    <div data-draft={same ? undefined : ""}>
      <BodyFields key={profile.units} value={draft} units={profile.units} onChange={setDraft} />
      <Button
        className="mt-4 w-full"
        disabled={same || !draft.sex}
        onClick={() => {
          saveBody(draft);
          onSaved?.();
        }}
      >
        Save
      </Button>
    </div>
  );
}

/** For anyone who set up before these were asked. Their first weights stay on the light side until they answer. */
export function BodyDetailsPrompt() {
  const profile = useFitness((state) => state.profile);
  const personId = useFitness((state) => state.personId);
  if (!profile || profile.sex) return null;
  return (
    <Card className="mb-4">
      <h2 className="font-medium">{profile.name ? `Set ${profile.name}'s first weights` : "Set your first weights"}</h2>
      <p className="mt-1 mb-4 text-sm text-muted">These pick a sensible weight for lifts you haven't logged yet. Until then they start light.</p>
      <BodyDetailsForm key={personId} profile={profile} />
    </Card>
  );
}
