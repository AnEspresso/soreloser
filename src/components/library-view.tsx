import { Link } from "@tanstack/react-router";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import { allExercises, createCustom } from "@/lib/fitness/catalog";
import { bestSetE1rm, canDo, formatWeight, SELECTABLE_KITS } from "@/lib/fitness/engine";
import { restrictionFor } from "@/lib/fitness/injuries";
import { useFitness } from "@/lib/fitness/store";
import { KIT_LABEL, MUSCLE_LABEL, MUSCLE_ORDER, type Kit, type Muscle } from "@/lib/fitness/types";
import { Chip, TextInput } from "./ui";
import { Drawer } from "vaul";
import { Button } from "./ui";

export function LibraryView() {
  const profile = useFitness((state) => state.profile);
  const history = useFitness((state) => state.history);
  const injuries = useFitness((state) => state.injuries);
  const custom = useFitness((state) => state.customExercises);
  const addCustom = useFitness((state) => state.addCustom);
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState<Muscle | "all">("all");
  const [kit, setKit] = useState<Kit | "all">("all");
  const [onlyMine, setOnlyMine] = useState(true);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState("");
  const [primary, setPrimary] = useState<Muscle>("chest");
  const [customKit, setCustomKit] = useState<Kit>("dumbbell");
  const [compound, setCompound] = useState(true);
  const [perSide, setPerSide] = useState(false);

  const exercises = useMemo(() => {
    const q = query.trim().toLowerCase();
    return allExercises()
      .filter((exercise) => {
        if (!profile) return false;
        if (onlyMine && !exercise.custom && !canDo(exercise, profile)) return false;
        if (muscle !== "all" && !exercise.primary.includes(muscle)) return false;
        if (kit !== "all" && exercise.kit !== kit) return false;
        if (!q) return true;
        return (
          exercise.name.toLowerCase().includes(q) ||
          exercise.aliases?.some((alias) => alias.includes(q)) ||
          exercise.primary.some((item) => MUSCLE_LABEL[item].toLowerCase().includes(q)) ||
          KIT_LABEL[exercise.kit].toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.name.localeCompare(b.name));
    // `custom` is where the list itself comes from, inside allExercises().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, muscle, kit, onlyMine, profile, custom]);

  if (!profile) return null;

  return (
    <div className="rise">
      <header className="flex items-end justify-between pt-6">
        <div>
          <h1 className="text-3xl font-medium">Library</h1>
          <p className="mt-1 text-sm text-muted">{exercises.length} movements</p>
        </div>
        <Button variant="secondary" onClick={() => setOpen(true)}>
          New
        </Button>
      </header>

      <div className="relative mt-4">
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-faint" />
        <TextInput value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search movements" className="pl-10" />
      </div>

      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
        <Chip selected={onlyMine} onClick={() => setOnlyMine((value) => !value)}>
          I can do these
        </Chip>
        <Chip selected={muscle === "all"} onClick={() => setMuscle("all")}>
          All muscles
        </Chip>
        {MUSCLE_ORDER.map((item) => (
          <Chip key={item} selected={muscle === item} onClick={() => setMuscle(item)}>
            {MUSCLE_LABEL[item]}
          </Chip>
        ))}
      </div>
      <div className="no-scrollbar mt-2 flex gap-2 overflow-x-auto">
        <Chip selected={kit === "all"} onClick={() => setKit("all")}>
          Any gear
        </Chip>
        {SELECTABLE_KITS.map((item) => (
          <Chip key={item} selected={kit === item} onClick={() => setKit(item)}>
            {KIT_LABEL[item]}
          </Chip>
        ))}
        <Chip selected={kit === "bodyweight"} onClick={() => setKit("bodyweight")}>
          Bodyweight
        </Chip>
      </div>

      <ul className="mt-4 divide-y divide-line">
        {exercises.map((exercise) => {
          let best: number | null = null;
          for (const workout of history) {
            const entry = workout.entries.find((item) => item.exerciseId === exercise.id);
            if (!entry) continue;
            const estimate = bestSetE1rm(exercise, entry.sets, profile.bodyWeightLb);
            if (estimate != null && (best == null || estimate > best)) best = estimate;
          }
          return (
            <li key={exercise.id}>
              <Link to="/library/$exerciseId" params={{ exerciseId: exercise.id }} className="flex items-center justify-between gap-3 py-3">
                <span className="min-w-0">
                  <span className="block truncate font-medium">{exercise.name}</span>
                  <span className="text-sm text-muted">
                    {MUSCLE_LABEL[exercise.primary[0]!]} · {KIT_LABEL[exercise.kit]}
                    {exercise.custom ? " · Custom" : ""}
                    {restrictionFor(exercise, injuries) === "avoid" ? " · Out" : ""}
                  </span>
                </span>
                {best != null ? (
                  <span className="shrink-0 text-sm text-muted tabular-nums">{formatWeight(best, profile.units)}</span>
                ) : null}
              </Link>
            </li>
          );
        })}
      </ul>
      {exercises.length === 0 ? <p className="mt-8 text-sm text-muted">Nothing matches. Clear a filter or add a custom movement.</p> : null}

      <Drawer.Root open={open} onOpenChange={setOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-bg/80" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-elevated p-4 pb-safe">
            <Drawer.Handle className="mx-auto mb-4 h-1 w-10 rounded-full bg-line-strong" />
            <Drawer.Title className="text-lg font-medium">New movement</Drawer.Title>
            <label className="mt-4 block text-sm text-muted">
              Name
              <TextInput className="mt-2" value={name} maxLength={48} onChange={(event) => setName(event.target.value)} />
            </label>
            <label className="mt-3 block text-sm text-muted">
              Muscle
              <select
                className="mt-2 h-11 w-full rounded-lg border border-line bg-subtle px-3"
                value={primary}
                onChange={(event) => setPrimary(event.target.value as Muscle)}
              >
                {MUSCLE_ORDER.map((item) => (
                  <option key={item} value={item}>
                    {MUSCLE_LABEL[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 block text-sm text-muted">
              Equipment
              <select
                className="mt-2 h-11 w-full rounded-lg border border-line bg-subtle px-3"
                value={customKit}
                onChange={(event) => setCustomKit(event.target.value as Kit)}
              >
                {[...SELECTABLE_KITS, "bodyweight" as const].map((item) => (
                  <option key={item} value={item}>
                    {KIT_LABEL[item]}
                  </option>
                ))}
              </select>
            </label>
            <label className="mt-3 flex items-center justify-between text-sm">
              Compound lift
              <input type="checkbox" checked={compound} onChange={(event) => setCompound(event.target.checked)} />
            </label>
            <label className="mt-3 flex items-center justify-between text-sm">
              One side at a time
              <input type="checkbox" checked={perSide} onChange={(event) => setPerSide(event.target.checked)} />
            </label>
            <Button
              className="mt-5 w-full"
              disabled={!name.trim()}
              onClick={() => {
                addCustom(createCustom({ name, primary, kit: customKit, compound, perSide }));
                setName("");
                setPerSide(false);
                setOpen(false);
              }}
            >
              Save movement
            </Button>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </div>
  );
}
