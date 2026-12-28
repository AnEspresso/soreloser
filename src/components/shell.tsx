import { Link, useRouterState } from "@tanstack/react-router";
import { House, Library, LineChart, UserRound } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { askToKeep } from "@/lib/backup/copies";
import { useDevice } from "@/lib/device";
import { useFitness } from "@/lib/fitness/store";
import { cn } from "@/lib/utils";
import { Onboarding } from "./onboarding";
import { CardioComposer } from "./cardio-composer";
import { RestBell } from "./rest-bell";
import { InjuryComposer } from "./injury-composer";

const tabs = [
  { to: "/", label: "Today", icon: House },
  { to: "/library", label: "Library", icon: Library },
  { to: "/progress", label: "Progress", icon: LineChart },
  { to: "/you", label: "You", icon: UserRound },
] as const;

export function AppShell({ children }: { children: ReactNode }) {
  const profile = useFitness((state) => state.profile);
  const active = useFitness((state) => state.active);
  const pathname = useRouterState({ select: (state) => state.location.pathname });

  const started = Boolean(profile);
  useEffect(() => {
    if (started) void askToKeep();
  }, [started]);

  if (!profile) {
    return (
      <div className="mx-auto min-h-dvh w-full max-w-lg px-4 pt-safe">
        <SaveTrouble />
        <Onboarding />
        <Notice />
      </div>
    );
  }

  const immersive = pathname.startsWith("/session");
  const showResume = !immersive && active?.status === "active";

  return (
    <div className="min-h-dvh">
      <Notice />
      <RestBell />
      <div className={cn("mx-auto w-full max-w-5xl px-4 pt-safe", showResume ? "pb-44" : immersive ? "pb-28" : "pb-28")}>
        <SaveTrouble />
        {children}
        <InjuryComposer />
        <CardioComposer />
      </div>
      {showResume ? (
        <div className="above-nav fixed inset-x-0 z-30 px-4">
          <Link
            to="/session"
            className="press knurl mx-auto flex max-w-5xl items-center justify-between rounded-2xl px-4 py-3"
          >
            <span className="font-medium">Resume session</span>
            <span className="text-sm">{active.title}</span>
          </Link>
        </div>
      ) : null}
      {immersive ? null : (
        <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-bg/95">
          <div className="mx-auto grid max-w-5xl grid-cols-4 px-2 pt-1 pb-safe">
            {tabs.map((tab) => {
              const on =
                tab.to === "/"
                  ? pathname === "/"
                  : tab.to === "/progress"
                    ? pathname.startsWith("/progress") || pathname.startsWith("/history")
                    : pathname === tab.to || pathname.startsWith(`${tab.to}/`);
              const Icon = tab.icon;
              return (
                <Link
                  key={tab.to}
                  to={tab.to}
                  className={cn(
                    "flex h-14 flex-col items-center justify-center gap-1 text-xs font-medium",
                    on ? "text-good" : "text-faint",
                  )}
                >
                  <Icon className="size-5" />
                  {tab.label}
                </Link>
              );
            })}
          </div>
        </nav>
      )}
    </div>
  );
}

function SaveTrouble() {
  const failed = useDevice((state) => state.saveFailed);
  if (!failed) return null;
  return (
    <p className="mt-3 rounded-2xl bg-bad p-3 text-sm" role="alert">
      This browser is out of space, so new entries aren't being saved. Open You and save a backup now.
    </p>
  );
}

function Notice() {
  const notice = useDevice((state) => state.notice);
  const tell = useDevice((state) => state.tell);
  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => tell(null), 4000);
    return () => window.clearTimeout(id);
  }, [notice, tell]);
  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-60 px-4 pt-safe" role="status">
      {notice ? <p className="rise mx-auto max-w-sm rounded-2xl bg-accent px-4 py-3 text-center text-sm font-medium text-accent-fg">{notice}</p> : null}
    </div>
  );
}
