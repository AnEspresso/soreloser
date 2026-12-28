import { Drawer } from "vaul";
import { format } from "date-fns";
import { Camera, ClipboardPaste, Images } from "lucide-react";
import { useMemo, useRef, useState, type ReactNode } from "react";
import {
  BODY_PART_LABEL,
  BODY_PARTS,
  CLASS_LABEL,
  CLASS_TYPES,
  classShare,
  creditList,
  EFFORT_HINT,
  EFFORT_LABEL,
  EFFORTS,
  type BodyPart,
  findTwin,
  type CardioLog,
  type CardioSource,
  type ClassType,
  type Effort,
  type MuscleShare,
} from "@/lib/fitness/cardio";
import { useDevice } from "@/lib/device";
import { readParked } from "@/lib/fitness/people";
import { useFitness } from "@/lib/fitness/store";
import { MUSCLE_LABEL, MUSCLE_ORDER, type Muscle } from "@/lib/fitness/types";
import { localStamp, parseHealth, type HealthWorkout } from "@/lib/photo/health";
import { isEmpty, mergeSummaries, type Summary } from "@/lib/photo/summary";
import { cn } from "@/lib/utils";
import { Confirm } from "./bits";
import { NOT_SAVED, personName } from "./people";
import { Button, Chip, SelectInput, TextInput } from "./ui";

const HEALTH_STEPS = [
  "In the Peloton app, let it save workouts to Apple Health.",
  "Get the free Actions app by Sindre Sorhus. It needs iOS 26. Shortcuts can't read workouts without it.",
  "In Shortcuts, start a new shortcut and add Find Workout. Ask for the last few workouts, and allow Health when it asks.",
  "Add Repeat with Each, with a Text action inside it: Type | Start | Duration | Active calories. Pick each one from the repeated workout, and leave the start blank if it isn't offered.",
  "After the repeat, add Combine Text with new lines, then Copy to Clipboard.",
  "Run it after a class, then paste here.",
];

export function CardioComposer() {
  const composer = useFitness((state) => state.cardioComposer);
  const cardio = useFitness((state) => state.cardio);
  if (!composer) return null;
  const editing = composer.editId ? cardio.find((item) => item.id === composer.editId) : undefined;
  return <CardioForm key={editing?.id ?? "new"} editing={editing} />;
}

const SOMEONE_ELSE = "someone-else";

type Field = "type" | "minutes" | "calories" | "at" | "distanceMi" | "outputKj";

function numberOf(value: string): number | undefined {
  const parsed = Number(value.replace(",", ""));
  return value.trim() && Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

function CardioForm({ editing }: { editing?: CardioLog }) {
  const close = useFitness((state) => state.closeCardio);
  const save = useFitness((state) => state.saveCardio);
  const remove = useFitness((state) => state.removeCardio);

  const people = useFitness((state) => state.people);
  const personId = useFitness((state) => state.personId);
  const cardio = useFitness((state) => state.cardio);
  const tell = useDevice((state) => state.tell);

  const [source, setSource] = useState<CardioSource>(editing?.source ?? "peloton");
  const bike = source === "bike";
  /** Read from a photo or pasted. One Peloton account can hold two people's classes, so whose it is has to be asked. */
  const [brought, setBrought] = useState(false);
  const [who, setWho] = useState<string | null>(personId);
  const [cadence, setCadence] = useState(editing?.cadence ? String(editing.cadence) : "");
  const [resistance, setResistance] = useState(editing?.resistance ? String(editing.resistance) : "");
  const [bikeOutput, setBikeOutput] = useState(editing?.bikeOutput ? String(editing.bikeOutput) : "");
  const [type, setType] = useState<ClassType | "">(editing?.type ?? "");
  const [bodyPart, setBodyPart] = useState<BodyPart>(editing?.bodyPart ?? "full");
  const [title, setTitle] = useState(editing?.title ?? "");
  const [minutes, setMinutes] = useState(editing ? String(editing.minutes) : "");
  const [calories, setCalories] = useState(editing?.calories ? String(editing.calories) : "");
  const [distance, setDistance] = useState(editing?.distanceMi ? String(editing.distanceMi) : "");
  const [output, setOutput] = useState(editing?.outputKj ? String(editing.outputKj) : "");
  const [at, setAt] = useState(() => localStamp(editing ? new Date(editing.at) : new Date()));
  const [effort, setEffort] = useState<Effort>(editing?.effort ?? "moderate");
  const [body, setBody] = useState<MuscleShare | undefined>(editing?.body);
  const [other, setOther] = useState<number | undefined>();

  const [reading, setReading] = useState(false);
  const [message, setMessage] = useState("");
  const [notes, setNotes] = useState<string[]>([]);
  const [summaries, setSummaries] = useState<Summary[]>([]);
  const [touched, setTouched] = useState<Set<Field>>(new Set());
  const [filled, setFilled] = useState<Set<Field>>(new Set());
  const [pasteOpen, setPasteOpen] = useState(false);
  const [choices, setChoices] = useState<HealthWorkout[]>([]);
  const [removeOpen, setRemoveOpen] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const photosRef = useRef<HTMLInputElement>(null);

  const touch = (field: Field) => {
    setTouched((current) => new Set(current).add(field));
    setFilled((current) => {
      const next = new Set(current);
      next.delete(field);
      return next;
    });
  };

  const setters: Record<Field, (value: string) => void> = {
    type: (value) => setType(value as ClassType | ""),
    minutes: setMinutes,
    calories: setCalories,
    at: (value) => setAt(value || localStamp(new Date())),
    distanceMi: setDistance,
    outputKj: setOutput,
  };

  /** Puts read values in the form. A value the person typed always stays. */
  const fill = (values: Partial<Record<Field, string | number | undefined>>) => {
    const next = new Set<Field>();
    for (const field of Object.keys(setters) as Field[]) {
      if (touched.has(field)) continue;
      const value = values[field];
      if (value !== undefined) {
        setters[field](String(value));
        next.add(field);
      } else if (filled.has(field)) setters[field]("");
    }
    setFilled(next);
  };

  const askWhose = () => {
    if (!brought) setWho(null);
    setBrought(true);
  };

  const onPhotos = async (files: File[]) => {
    if (!files.length || reading) return;
    setReading(true);
    setMessage("");
    try {
      const { readPhotos } = await import("@/lib/photo/browser");
      const read = await readPhotos(files, new Date());
      const list = [...summaries, ...read.filter((item) => !isEmpty(item))];
      const blank = read.filter(isEmpty).length;
      setSummaries(list);
      if (list.length) {
        askWhose();
        const merged = mergeSummaries(list);
        fill(merged);
        if (merged.bodyPart && !touched.has("type")) setBodyPart(merged.bodyPart);
        if (merged.title) setTitle(merged.title);
        if (merged.body) {
          setBody(merged.body);
          setOther(merged.otherMuscles);
        }
        setNotes(merged.notes);
      }
      setMessage(
        blank === read.length
          ? "Nothing on that photo could be read. Try again closer and straight on, or type it in."
          : blank
            ? "One photo could not be read. Check the values below."
            : "Read from your photo. Check each value before you save.",
      );
    } catch (error) {
      setMessage(`${error instanceof Error && "stage" in error ? error.message : "The photo reader did not start."} You can type the workout in, or try again.`);
    } finally {
      setReading(false);
    }
  };

  const pick = (workout: HealthWorkout) => {
    // Each pasted workout can be someone else's, so the answer to the last one doesn't carry over.
    setBrought(true);
    setWho(null);
    fill({ type: workout.type, minutes: workout.minutes, calories: workout.calories, at: workout.at });
    if (workout.bodyPart) setBodyPart(workout.bodyPart);
    setTitle("");
    setChoices([]);
    setPasteOpen(false);
    setMessage(
      workout.at
        ? "Filled in from Apple Health. Check each value before you save."
        : "Filled in from Apple Health, with no start time. Set when it was, and check the rest.",
    );
  };

  const onPaste = (text: string) => {
    const found = parseHealth(text, new Date());
    setChoices(found);
    if (!found.length) setMessage("No workouts in that text. Each line needs a type, a start, and a duration, split by |.");
    else setMessage("");
  };

  const mins = numberOf(minutes);
  const when = new Date(at);
  const future = Number.isFinite(when.getTime()) && when.getTime() > Date.now() + 60_000;
  const ready = Boolean(who && who !== SOMEONE_ELSE && type && mins && mins <= 600 && Number.isFinite(when.getTime()) && !future);
  const credit = type && mins ? creditList({ type, bodyPart, minutes: mins, effort, body }) : [];
  const bodyTotal = body ? Object.values(body).reduce((sum, value) => sum + value, 0) : 0;

  const twin = useMemo(() => {
    if (!mins || !Number.isFinite(when.getTime())) return null;
    for (const person of people) {
      const logs = person.id === personId ? cardio : (readParked(person.id)?.cardio ?? []);
      if (findTwin(logs, when, mins, editing?.id)) return person;
    }
    return null;
    // `at` is what `when` is made from.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mins, at, people, personId, cardio, editing?.id]);

  const onSave = () => {
    if (!type || !mins || !ready || !who) return;
    const shares = Object.entries(body ?? {}).filter(([, share]) => share > 0);
    const ok = save(
      {
        source,
        type,
        bodyPart: type === "strength" ? bodyPart : undefined,
        title: (!bike && title) || undefined,
        at: when.toISOString(),
        minutes: Math.round(mins),
        calories: numberOf(calories) ? Math.round(numberOf(calories)!) : undefined,
        distanceMi: numberOf(distance),
        outputKj: !bike && numberOf(output) ? Math.round(numberOf(output)!) : undefined,
        cadence: bike ? numberOf(cadence) : undefined,
        resistance: bike ? numberOf(resistance) : undefined,
        bikeOutput: bike ? numberOf(bikeOutput) : undefined,
        effort,
        body: !bike && shares.length ? (Object.fromEntries(shares) as MuscleShare) : undefined,
      },
      editing?.id,
      who,
    );
    if (!ok) setMessage(who === personId ? "Something in the form isn't right. Check the numbers." : NOT_SAVED);
    else if (who !== personId) tell(`Saved to ${personName(people.find((person) => person.id === who))}'s log.`);
  };

  return (
    <Drawer.Root open onOpenChange={(open) => { if (!open) close(); }}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-bg/80" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-elevated p-4 pb-safe" aria-describedby={undefined}>
          <Drawer.Handle className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />
          <div className="drawer-scroll">
            <Drawer.Title className="text-lg font-medium">{editing ? (bike ? "Bike ride" : "Peloton workout") : "Log a ride or class"}</Drawer.Title>

            {editing ? null : (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Chip className="w-full" selected={!bike} onClick={() => setSource("peloton")}>
                  Peloton class
                </Chip>
                <Chip
                  className="w-full"
                  selected={bike}
                  onClick={() => {
                    setSource("bike");
                    touch("type");
                    setType("cycling");
                  }}
                >
                  Free ride
                </Chip>
              </div>
            )}
            {bike ? (
              <p className="mt-3 text-sm text-muted">For a ride without a class, such as Free Ride on a Stryde. Type the numbers from the bike's screen, or leave them blank.</p>
            ) : null}

            {editing || bike ? null : (
              <>
                <p className="mt-3 text-sm text-muted">
                  Take a picture of the workout summary. A second one of Body activity gives credit to the right muscles.
                </p>
                <div className="mt-4 grid grid-cols-2 gap-2">
                  <Button variant="secondary" disabled={reading} onClick={() => cameraRef.current?.click()}>
                    <Camera className="size-4" /> Take photo
                  </Button>
                  <Button variant="secondary" disabled={reading} onClick={() => photosRef.current?.click()}>
                    <Images className="size-4" /> Choose photos
                  </Button>
                </div>
                <PhotoInput inputRef={cameraRef} camera label="Take photo" onFiles={onPhotos} />
                <PhotoInput inputRef={photosRef} label="Choose photos" onFiles={onPhotos} />
                <button type="button" className="press mt-2 flex h-11 items-center gap-2 text-sm text-muted" onClick={() => setPasteOpen((value) => !value)}>
                  <ClipboardPaste className="size-4" /> Paste from Apple Health
                </button>
                {pasteOpen ? (
                  <div className="mb-2">
                    <textarea
                      aria-label="Workouts from Apple Health"
                      className="h-20 w-full rounded-lg border border-line bg-subtle p-3 text-fg outline-none focus-visible:border-accent"
                      placeholder="Run your shortcut, then paste here"
                      onChange={(event) => onPaste(event.target.value)}
                    />
                    <details className="text-sm text-muted">
                      <summary className="flex min-h-11 items-center">How to make the shortcut</summary>
                      <ol className="list-decimal space-y-1 pl-5">
                        {HEALTH_STEPS.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ol>
                    </details>
                    <ul className="mt-1 space-y-1">
                      {choices.map((workout) => (
                        <li key={`${workout.at}-${workout.name}`}>
                          <button type="button" className="press w-full rounded-2xl bg-subtle px-3 py-3 text-left" onClick={() => pick(workout)}>
                            <span className="font-medium">{workout.name}</span>
                            <span className="mt-0.5 block text-sm text-muted">
                              {workout.at ? `${format(new Date(workout.at), "EEE, MMM d, h:mm a")} · ` : ""}{workout.minutes} min
                              {workout.calories ? ` · ${workout.calories} cal` : ""}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </>
            )}

            <div aria-live="polite">
              {reading ? <p className="mt-2 text-sm text-warn">Reading the photo on your phone. This can take a few seconds.</p> : null}
              {message && !reading ? <p className="mt-2 text-sm text-warn">{message}</p> : null}
              {notes.length && !reading ? (
                <ul className="mt-1 space-y-1 text-sm text-muted">
                  {notes.map((note) => (
                    <li key={note}>{note}</li>
                  ))}
                </ul>
              ) : null}
            </div>

            {bike ? null : <Labeled text="Class type" read={filled.has("type")}>
              <SelectInput
                aria-label="Class type"
                value={type}
                onChange={(event) => {
                  touch("type");
                  setType(event.target.value as ClassType | "");
                }}
              >
                <option value="">Choose one</option>
                {CLASS_TYPES.map((item) => (
                  <option key={item} value={item}>
                    {CLASS_LABEL[item]}
                  </option>
                ))}
              </SelectInput>
            </Labeled>}

            {type === "strength" ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {BODY_PARTS.map((item) => (
                  <Chip key={item} selected={bodyPart === item} onClick={() => setBodyPart(item)}>
                    {BODY_PART_LABEL[item]}
                  </Chip>
                ))}
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-3">
              <Labeled text="Minutes" read={filled.has("minutes")}>
                <TextInput inputMode="numeric" aria-label="Minutes" value={minutes} onChange={(event) => { touch("minutes"); setMinutes(event.target.value); }} />
              </Labeled>
              <Labeled text="Calories" read={filled.has("calories")}>
                <TextInput inputMode="numeric" aria-label="Calories" placeholder="Optional" value={calories} onChange={(event) => { touch("calories"); setCalories(event.target.value); }} />
              </Labeled>
              <Labeled text="Distance, miles" read={filled.has("distanceMi")}>
                <TextInput inputMode="decimal" aria-label="Distance in miles" placeholder="Optional" value={distance} onChange={(event) => { touch("distanceMi"); setDistance(event.target.value); }} />
              </Labeled>
              {bike ? (
                <>
                  <Labeled text="Cadence, rpm">
                    <TextInput inputMode="numeric" aria-label="Average cadence" placeholder="Optional" value={cadence} onChange={(event) => setCadence(event.target.value)} />
                  </Labeled>
                  <Labeled text="Resistance">
                    <TextInput inputMode="numeric" aria-label="Average resistance" placeholder="Optional" value={resistance} onChange={(event) => setResistance(event.target.value)} />
                  </Labeled>
                  <Labeled text="Output, as shown">
                    <TextInput inputMode="numeric" aria-label="Output from the bike's screen" placeholder="Optional" value={bikeOutput} onChange={(event) => setBikeOutput(event.target.value)} />
                  </Labeled>
                </>
              ) : (
                <Labeled text="Output, kJ" read={filled.has("outputKj")}>
                  <TextInput inputMode="numeric" aria-label="Output in kilojoules" placeholder="Optional" value={output} onChange={(event) => { touch("outputKj"); setOutput(event.target.value); }} />
                </Labeled>
              )}
            </div>

            <Labeled text="Started" read={filled.has("at")}>
              <TextInput
                className="min-w-0 appearance-none"
                type="datetime-local"
                aria-label="Started"
                value={at}
                onChange={(event) => {
                  touch("at");
                  setAt(event.target.value);
                }}
              />
            </Labeled>
            {summaries.length && !filled.has("at") && !touched.has("at") ? (
              <p className="mt-1 text-sm text-warn">No date was read from the photo, so this is set to now. Change it if the workout was earlier.</p>
            ) : null}
            {future ? <p className="mt-1 text-sm text-warn">That time hasn't happened yet.</p> : null}

            <p className="mt-4 mb-2 text-sm text-muted">How hard it felt</p>
            <div className="grid grid-cols-3 gap-2">
              {EFFORTS.map((item) => (
                <Chip key={item} className="w-full" selected={effort === item} onClick={() => setEffort(item)}>
                  {EFFORT_LABEL[item]}
                </Chip>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted">{EFFORT_HINT[effort]}</p>

            {body && !bike ? (
              <BodyShare
                body={body}
                other={other}
                total={bodyTotal}
                onChange={setBody}
                onClear={() => {
                  setBody(undefined);
                  setOther(undefined);
                }}
              />
            ) : null}

            {type && mins ? (
              <div className="mt-4 rounded-2xl bg-subtle p-3 text-sm">
                <p className="font-medium">Muscle credit</p>
                <p className="mt-1 text-muted">
                  {credit.length
                    ? `Lowers recovery by about ${credit.slice(0, 5).map((item) => `${item.points} for ${MUSCLE_LABEL[item.muscle].toLowerCase()}`).join(", ")}.`
                    : type === "other"
                      ? "None. Pick a class type to give credit."
                      : "None. This kind of class doesn't tire the muscles you lift with."}
                </p>
                <p className="mt-1 text-faint">
                  {body ? "Split by Peloton's Body activity." : Object.keys(classShare({ type, bodyPart })).length ? "An estimate from the class type, minutes and effort." : ""}
                </p>
              </div>
            ) : null}

            {people.length > 1 || brought ? (
              <div className="mt-4">
                <p className={cn("mb-2 text-sm", who ? "text-muted" : "text-warn")}>Whose workout was this?</p>
                <div className="grid grid-cols-2 gap-2">
                  {(people.length > 1 ? people.filter((person) => person.name || person.id === personId) : people).map((person) => (
                    <Chip key={person.id} className="w-full truncate" selected={who === person.id} onClick={() => setWho(person.id)}>
                      {person.name || "Mine"}
                    </Chip>
                  ))}
                  {people.length === 1 ? (
                    <Chip className="w-full" selected={who === SOMEONE_ELSE} onClick={() => setWho(SOMEONE_ELSE)}>
                      Someone else's
                    </Chip>
                  ) : null}
                </div>
                {who === SOMEONE_ELSE ? <p className="mt-2 text-sm text-warn">Then it won't go in this log. To keep theirs too, add them with the circle at the top of Today.</p> : null}
              </div>
            ) : null}
            {twin ? <p className="mt-3 text-sm text-warn">{personName(twin)} already has a workout from about then, with the same length.</p> : null}

            <Button className="mt-5 w-full" size="lg" disabled={!ready || reading} onClick={onSave}>
              {editing ? "Save" : "Save workout"}
            </Button>
            {editing ? (
              <Button variant="ghost" className="mt-2 w-full" onClick={() => setRemoveOpen(true)}>
                Delete workout
              </Button>
            ) : (
              bike ? null : <p className="mt-3 text-sm text-faint">Photos are read on this device. They are not uploaded or saved.</p>
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
      <Confirm
        open={removeOpen}
        onOpenChange={setRemoveOpen}
        title="Delete this workout?"
        body="Its calories and muscle credit go with it."
        confirm="Delete"
        danger
        onConfirm={() => editing && remove(editing.id)}
      />
    </Drawer.Root>
  );
}

function PhotoInput({
  inputRef,
  camera,
  label,
  onFiles,
}: {
  inputRef: React.RefObject<HTMLInputElement | null>;
  camera?: boolean;
  label: string;
  onFiles: (files: File[]) => void;
}) {
  return (
    <input
      ref={inputRef}
      type="file"
      accept="image/*"
      aria-label={label}
      className="hidden"
      {...(camera ? { capture: "environment" as const } : { multiple: true })}
      onChange={(event) => {
        const files = [...(event.target.files ?? [])];
        event.target.value = "";
        onFiles(files);
      }}
    />
  );
}

function Labeled({ text, read, children }: { text: string; read?: boolean; children: ReactNode }) {
  return (
    <div className="mt-4">
      <p className="mb-2 flex items-baseline justify-between gap-2 text-sm text-muted">
        <span>{text}</span>
        {read ? <span className="text-xs text-good">Read for you</span> : null}
      </p>
      {children}
    </div>
  );
}

function BodyShare({
  body,
  other,
  total,
  onChange,
  onClear,
}: {
  body: MuscleShare;
  other?: number;
  total: number;
  onChange: (body: MuscleShare) => void;
  onClear: () => void;
}) {
  const shown = MUSCLE_ORDER.filter((muscle) => body[muscle] !== undefined).sort((a, b) => body[b]! - body[a]!);
  const over = total + (other ?? 0) > 100.5;
  return (
    <div className="mt-4">
      <div className="flex items-baseline justify-between">
        <p className="text-sm text-muted">Body activity, percent</p>
        <button type="button" className="press text-sm text-muted" onClick={onClear}>
          Don't use
        </button>
      </div>
      <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-2">
        {shown.map((muscle: Muscle) => (
          <label key={muscle} className="flex items-center justify-between gap-2 text-sm">
            {MUSCLE_LABEL[muscle]}
            <TextInput
              className="w-16 text-center"
              inputMode="numeric"
              aria-label={`${MUSCLE_LABEL[muscle]} percent`}
              value={String(body[muscle] ?? "")}
              onChange={(event) => {
                const value = Math.min(100, Math.max(0, Math.round(Number(event.target.value) || 0)));
                onChange({ ...body, [muscle]: value });
              }}
            />
          </label>
        ))}
      </div>
      <p className={cn("mt-2 text-sm", over ? "text-warn" : "text-faint")}>
        {over
          ? "These add up to more than 100. Check them against the photo."
          : other
            ? `Peloton lists ${other}% as other muscles. That part isn't credited to anything.`
            : "Any muscle not listed gets no credit."}
      </p>
    </div>
  );
}
