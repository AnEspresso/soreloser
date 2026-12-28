import { Check, UserRoundPlus } from "lucide-react";
import { useState } from "react";
import { Drawer } from "vaul";
import { useDevice } from "@/lib/device";
import { MAX_PEOPLE, type Person } from "@/lib/fitness/people";
import { useFitness } from "@/lib/fitness/store";
import { cn } from "@/lib/utils";
import { Button, TextInput } from "./ui";

export const NOT_SAVED = "This browser is out of space, so nothing was changed. Save a backup first.";

export function personName(person: Person | undefined): string {
  return person?.name || "Unnamed";
}

/** Switches, and says who is on screen now. */
export function useSwitch() {
  const switchPerson = useFitness((state) => state.switchPerson);
  const people = useFitness((state) => state.people);
  const tell = useDevice((state) => state.tell);
  return (id: string) => {
    const ok = switchPerson(id);
    tell(ok ? `Now showing ${personName(people.find((person) => person.id === id))}'s plan.` : "That log couldn't be opened. A backup can bring it back, under You.");
    return ok;
  };
}

function Initial({ person, on }: { person: Person; on: boolean }) {
  return (
    <span className={cn("grid size-9 place-items-center rounded-full text-sm font-medium", on ? "bg-accent text-accent-fg" : "bg-subtle text-muted shadow-ring")}>
      {(person.name || "?").charAt(0).toUpperCase()}
    </span>
  );
}

/** Two people switch with one tap. With one, or more than two, it opens the list. */
export function PeopleSwitch() {
  const people = useFitness((state) => state.people);
  const personId = useFitness((state) => state.personId);
  const [open, setOpen] = useState(false);
  const change = useSwitch();
  if (!people.length) return null;
  const pair = people.length === 2;
  return (
    <>
      <div className="flex" role="group" aria-label="Who is training">
        {(pair ? people : people.filter((person) => person.id === personId)).map((person) => {
          const on = person.id === personId;
          return (
            <button
              key={person.id}
              type="button"
              className="press grid size-11 place-items-center"
              aria-pressed={pair ? on : undefined}
              aria-label={pair && !on ? `Switch to ${personName(person)}` : `${personName(person)}, people on this phone`}
              onClick={() => (pair && !on ? change(person.id) : setOpen(true))}
            >
              <Initial person={person} on={on} />
            </button>
          );
        })}
      </div>
      <PeopleSheet open={open} onOpenChange={setOpen} />
    </>
  );
}

export function PeopleSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  return (
    <Drawer.Root open={open} onOpenChange={onOpenChange}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-bg/80" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-elevated p-4 pb-safe" aria-describedby={undefined}>
          <Drawer.Handle className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />
          <Drawer.Title className="text-lg font-medium">Who's training?</Drawer.Title>
          <p className="mt-1 text-sm text-muted">Each person has their own plan, log, injuries and body weight.</p>
          <PeopleList onDone={() => onOpenChange(false)} />
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}

function PeopleList({ onDone }: { onDone: () => void }) {
  const people = useFitness((state) => state.people);
  const personId = useFitness((state) => state.personId);
  const updateProfile = useFitness((state) => state.updateProfile);
  const addPerson = useFitness((state) => state.addPerson);
  const tell = useDevice((state) => state.tell);
  const change = useSwitch();
  const [name, setName] = useState("");
  const me = people.find((person) => person.id === personId);
  const needsName = !me?.name;

  const add = () => {
    if (needsName) updateProfile({ name: name.trim() });
    if (addPerson()) onDone();
    else tell(NOT_SAVED);
  };

  return (
    <>
      <ul className="mt-3 divide-y divide-line">
        {people.map((person) => (
          <li key={person.id}>
            <button
              type="button"
              className="press flex h-14 w-full items-center gap-3 text-left"
              aria-pressed={person.id === personId}
              onClick={() => {
                if (person.id === personId || change(person.id)) onDone();
              }}
            >
              <Initial person={person} on={person.id === personId} />
              <span className="flex-1 truncate font-medium">{personName(person)}</span>
              {person.id === personId ? <Check className="size-5 text-muted" /> : null}
            </button>
          </li>
        ))}
      </ul>
      {people.length < MAX_PEOPLE ? (
        <>
          {needsName ? (
            <label className="mt-3 block text-sm text-muted">
              Your own name first, so the two logs don't get mixed up
              <TextInput className="mt-2" maxLength={24} value={name} onChange={(event) => setName(event.target.value)} />
            </label>
          ) : null}
          <Button variant="secondary" className="mt-4 w-full" disabled={needsName && !name.trim()} onClick={add}>
            <UserRoundPlus className="size-4" /> Add a person
          </Button>
        </>
      ) : null}
    </>
  );
}
