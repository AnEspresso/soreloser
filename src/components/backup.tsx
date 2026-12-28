import { format, formatDistanceToNow } from "date-fns";
import { useEffect, useRef, useState } from "react";
import { APP_NAME } from "@/app";
import { askToKeep, keepCopy, listCopies, onHomeScreen, type Copy } from "@/lib/backup/copies";
import { makeBackup, readBackup, saveBackup, type BackupPerson } from "@/lib/backup/file";
import { backupDue, useDevice } from "@/lib/device";
import { useFitness, type ImportChoice } from "@/lib/fitness/store";
import { Confirm, Section } from "./bits";
import { NOT_SAVED, personName } from "./people";
import { Button, Card, Chip, SelectInput } from "./ui";

/** Saves everyone on this phone to one file, and remembers that it happened. */
function useSaveBackup() {
  const noteBackup = useDevice((state) => state.noteBackup);
  const tell = useDevice((state) => state.tell);
  return async () => {
    const result = await saveBackup(makeBackup(useFitness.getState()));
    if (result === "cancelled") return;
    noteBackup();
    tell(result === "shared" ? "Backup saved." : "Backup downloaded.");
  };
}

/** Shown on Today only when there is something new to lose. */
export function BackupReminder() {
  const device = useDevice();
  const save = useSaveBackup();
  if (!backupDue(device, new Date())) return null;
  const things = `${device.unsaved} new ${device.unsaved === 1 ? "entry" : "entries"}`;
  return (
    <Card className="mb-4">
      <h2 className="font-medium">Save a backup</h2>
      <p className="mt-1 text-sm text-muted">
        {device.lastBackupAt ? `${things} since the last one, ${formatDistanceToNow(new Date(device.lastBackupAt), { addSuffix: true })}.` : `${things}, and no backup yet.`} Choose Save to Files, then iCloud Drive.
      </p>
      <div className="mt-3 flex gap-2">
        <Button variant="secondary" className="flex-1" onClick={() => device.snooze()}>
          Later
        </Button>
        <Button className="flex-1" onClick={() => void save()}>
          Save backup
        </Button>
      </div>
    </Card>
  );
}

function count(person: BackupPerson): string {
  const { history, cardio } = person.data;
  return `${history.length} ${history.length === 1 ? "session" : "sessions"}, ${cardio.length} ${cardio.length === 1 ? "ride or class" : "rides and classes"}`;
}

/** Reads a backup and asks who each log belongs to. A phone with nothing on it just takes it in. */
export function useImport() {
  const people = useFitness((state) => state.people);
  const profile = useFitness((state) => state.profile);
  const importPeople = useFitness((state) => state.importPeople);
  const tell = useDevice((state) => state.tell);
  const fileRef = useRef<HTMLInputElement>(null);
  const [found, setFound] = useState<ImportChoice[] | null>(null);
  const [message, setMessage] = useState("");

  const apply = async (choices: ImportChoice[]) => {
    await keepCopy(makeBackup(useFitness.getState()), true);
    const ok = importPeople(choices);
    setFound(null);
    if (ok) tell("Backup brought in.");
    setMessage(ok ? "" : NOT_SAVED);
  };

  const take = (raw: unknown) => {
    const list = readBackup(raw);
    if (!list) {
      setMessage(`That file is not a ${APP_NAME} backup, or it is damaged. Nothing was changed.`);
      return;
    }
    setMessage("");
    const match = (person: BackupPerson) =>
      people.find((item) => item.id === person.id) ?? people.find((item) => item.name && item.name.toLowerCase() === person.name.trim().toLowerCase());
    const choices = list.map((person) => ({ person, into: match(person)?.id ?? "new" }));
    if (!profile) void apply(choices.map((choice) => ({ ...choice, into: "new" })));
    else setFound(choices);
  };

  const clash = found ? new Set(found.filter((choice) => choice.into !== "new").map((choice) => choice.into)).size !== found.filter((choice) => choice.into !== "new").length : false;

  const node = (
    <>
      <input
        ref={fileRef}
        type="file"
        accept="application/json,.json"
        aria-label="Backup file"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          event.target.value = "";
          if (!file) return;
          void file
            .text()
            .then((text) => take(JSON.parse(text)))
            .catch(() => setMessage("That file could not be read. Nothing was changed."));
        }}
      />
      {message ? (
        <p className="mt-3 text-sm text-warn" role="status">
          {message}
        </p>
      ) : null}
      {found ? (
        <Card className="mt-3">
          <h3 className="font-medium" data-draft="">Whose log is this?</h3>
          {found.map((choice, index) => (
            <div key={index} className="mt-3">
              <p className="text-sm">
                {choice.person.name || "No name"} <span className="text-muted">· {count(choice.person)}</span>
              </p>
              <SelectInput
                className="mt-2"
                aria-label={`Where ${choice.person.name || "this log"} goes`}
                value={choice.into}
                onChange={(event) => setFound(found.map((item, at) => (at === index ? { ...item, into: event.target.value } : item)))}
              >
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    Replace {personName(person)}'s log
                  </option>
                ))}
                <option value="new">Add as another person</option>
              </SelectInput>
            </div>
          ))}
          <p className="mt-3 text-sm text-muted">{clash ? "Two logs can't go to the same person." : "Anyone you don't pick is left alone. A copy of today's logs is kept on this phone first."}</p>
          <div className="mt-3 flex gap-2">
            <Button variant="ghost" className="flex-1" onClick={() => setFound(null)}>
              Cancel
            </Button>
            <Button className="flex-1" disabled={clash} onClick={() => void apply(found)}>
              Bring it in
            </Button>
          </div>
        </Card>
      ) : null}
    </>
  );
  return { pick: () => fileRef.current?.click(), take, node };
}

export function useCopies() {
  const [copies, setCopies] = useState<Copy[]>([]);
  useEffect(() => {
    void listCopies().then(setCopies);
  }, []);
  return copies;
}

const REMIND: [number, string][] = [
  [7, "Weekly"],
  [30, "Monthly"],
  [0, "Off"],
];

export function BackupSection() {
  const lastBackupAt = useDevice((state) => state.lastBackupAt);
  const remindDays = useDevice((state) => state.remindDays);
  const setRemindDays = useDevice((state) => state.setRemindDays);
  const save = useSaveBackup();
  const importer = useImport();
  const copies = useCopies();
  const [kept, setKept] = useState<boolean | null>(null);

  useEffect(() => {
    void askToKeep().then(setKept);
  }, []);

  return (
    <Section title="Backup">
      <Card>
        <h3 className="font-medium">{lastBackupAt ? `Last saved ${format(new Date(lastBackupAt), "MMM d")}` : "No backup file yet"}</h3>
        <p className="mt-1 text-sm text-muted">
          Your log lives only in this browser. A file in iCloud Drive is what survives a lost phone or a cleared browser. It takes two taps, because a web app can't save there by itself.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-2">
          <Button onClick={() => void save()}>Save backup</Button>
          <Button variant="secondary" onClick={importer.pick}>
            Bring one in
          </Button>
        </div>
        <p className="mt-3 text-sm text-faint">The file holds everyone on this phone, body details and injuries included, and it isn't locked.</p>
        <p className="mt-4 mb-2 text-sm text-muted">Remind me when there's something new</p>
        <div className="grid grid-cols-3 gap-2">
          {REMIND.map(([days, label]) => (
            <Chip key={days} className="w-full" selected={remindDays === days} onClick={() => setRemindDays(days)}>
              {label}
            </Chip>
          ))}
        </div>
      </Card>
      {importer.node}
      <p className="mt-3 text-sm text-muted">
        {onHomeScreen()
          ? kept
            ? "This phone has agreed to keep the log when space runs low."
            : "Opened from the home screen, so Safari's 7-day cleanup doesn't apply."
          : "On an iPhone, add this to the home screen. Safari can clear a site's data after 7 days of use without opening it."}
      </p>
      {copies.length ? (
        <details className="mt-1">
          <summary className="flex min-h-11 items-center text-sm font-medium">Automatic copies on this phone</summary>
          <p className="text-sm text-muted">Made when you open the app and before a big change. They undo a mistake, but they go if the browser is cleared.</p>
          <ul className="mt-2 divide-y divide-line">
            {copies.map((copy) => (
              <li key={copy.key} className="flex items-center justify-between gap-3 py-1">
                <span className="text-sm">
                  {format(new Date(copy.file.savedAt), "EEE, MMM d, h:mm a")}
                  <span className="block text-muted">{copy.file.people.map((person) => person.name || "No name").join(" and ")}</span>
                </span>
                <Button variant="ghost" onClick={() => importer.take(copy.file)}>
                  Bring back
                </Button>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </Section>
  );
}

export function EraseSection() {
  const people = useFitness((state) => state.people);
  const personId = useFitness((state) => state.personId);
  const removePerson = useFitness((state) => state.removePerson);
  const loadSample = useFitness((state) => state.loadSample);
  const tell = useDevice((state) => state.tell);
  const [asking, setAsking] = useState<"erase" | "sample" | null>(null);
  const others = people.filter((person) => person.id !== personId);
  const name = people.find((person) => person.id === personId)?.name;
  const whose = name ? `${name}'s log` : "this log";

  const after = async (work: () => void) => {
    await keepCopy(makeBackup(useFitness.getState()), true);
    work();
  };

  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-2">
      <Button variant="secondary" onClick={() => setAsking("sample")}>
        Load sample training
      </Button>
      <Button variant="ghost" onClick={() => setAsking("erase")}>
        Erase {whose}
      </Button>
      <Confirm
        open={asking === "sample"}
        onOpenChange={(open) => setAsking(open ? "sample" : null)}
        title={`Replace ${whose} with sample training?`}
        body="Eight weeks of example sessions replace the history, injuries, rides and body weight. Settings stay."
        confirm="Load sample"
        onConfirm={() => void after(loadSample).then(() => tell("Sample training loaded."))}
      />
      <Confirm
        open={asking === "erase"}
        onOpenChange={(open) => setAsking(open ? "erase" : null)}
        title={`Erase ${whose}?`}
        body={`The plan, history, rides and injuries come off this phone.${others.length ? ` ${others.map(personName).join(" and ")} stays.` : ""} An automatic copy stays here for a while, in case you change your mind.`}
        confirm="Erase"
        danger
        onConfirm={() => void after(() => removePerson(personId))}
      />
    </div>
  );
}
