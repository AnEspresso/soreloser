import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { Link } from "@tanstack/react-router";
import { ChevronLeft } from "lucide-react";
import type { ReactNode } from "react";
import { WEEK_DISPLAY } from "@/lib/fitness/types";
import { cn } from "@/lib/utils";
import { Button } from "./ui";

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="mt-8">
      <div className="mb-3 flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-medium text-muted">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div className="rounded-lg bg-subtle px-3 py-2">
      <div className="truncate text-base font-medium tabular-nums">{value}</div>
      <div className="text-xs text-muted">{label}</div>
    </div>
  );
}

export function PageHeader({ title, to, kicker }: { title: string; to?: "/" | "/library" | "/history" | "/progress"; kicker?: string }) {
  return (
    <header className="flex items-center gap-3 pt-6">
      {to ? (
        <Link
          to={to}
          aria-label="Back"
          className="press grid size-11 place-items-center rounded-lg bg-elevated text-fg shadow-ring"
        >
          <ChevronLeft className="size-5" />
        </Link>
      ) : null}
      <div>
        {kicker ? <p className="text-sm text-muted">{kicker}</p> : null}
        <h1 className={cn("font-medium", kicker ? "text-2xl" : "text-3xl")}>{title}</h1>
      </div>
    </header>
  );
}

export function DayPicker({
  selected,
  onToggle,
}: {
  selected: number[];
  onToggle: (day: number) => void;
}) {
  return (
    <div className="grid grid-cols-7 gap-1">
      {WEEK_DISPLAY.map((day) => {
        const on = selected.includes(day.day);
        return (
          <button
            key={day.name}
            type="button"
            aria-pressed={on}
            aria-label={day.name}
            onClick={() => onToggle(day.day)}
            className={cn(
              "press h-11 rounded-lg text-sm font-medium",
              on ? "bg-accent text-accent-fg" : "bg-subtle text-muted",
            )}
          >
            {day.short}
          </button>
        );
      })}
    </div>
  );
}

export function Confirm({
  open,
  onOpenChange,
  title,
  body,
  confirm,
  danger,
  onConfirm,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  body: string;
  confirm: string;
  danger?: boolean;
  onConfirm: () => void;
}) {
  return (
    <AlertDialog.Root open={open} onOpenChange={onOpenChange}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="fixed inset-0 z-50 bg-bg/80" />
        <AlertDialog.Content className="fixed top-1/2 left-1/2 z-50 w-[min(24rem,calc(100%-2rem))] -translate-x-1/2 -translate-y-1/2 rounded-3xl bg-elevated p-4 shadow-ring">
          <AlertDialog.Title className="text-lg font-medium">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-sm text-muted">{body}</AlertDialog.Description>
          <div className="mt-5 flex justify-end gap-2">
            <AlertDialog.Cancel asChild>
              <Button variant="ghost">Keep</Button>
            </AlertDialog.Cancel>
            <AlertDialog.Action asChild>
              <Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>
                {confirm}
              </Button>
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
