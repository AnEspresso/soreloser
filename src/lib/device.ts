import { create } from "zustand";
import { createJSONStorage, persist, type StateStorage } from "zustand/middleware";

/** Things about this phone, not about a person: backups, and whether saving works. */
interface DeviceState {
  lastBackupAt: string | null;
  /** Workouts, rides and injuries saved since the last backup, for everyone on this phone. */
  unsaved: number;
  /** Days between reminders. 0 turns them off. */
  remindDays: number;
  snoozeUntil: string | null;
  /** The browser refused the last write, usually because its space is full. */
  saveFailed: boolean;
  /** One line shown for a few seconds. */
  notice: string | null;
  noteChange: () => void;
  noteBackup: (now?: Date) => void;
  snooze: (now?: Date) => void;
  setRemindDays: (days: number) => void;
  tell: (notice: string | null) => void;
}

const nowhere: StateStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };

export function browserStorage(): Storage | null {
  try {
    return typeof localStorage === "undefined" ? null : localStorage;
  } catch {
    return null;
  }
}

export const useDevice = create<DeviceState>()(
  persist(
    (set, get) => ({
      lastBackupAt: null,
      unsaved: 0,
      remindDays: 7,
      snoozeUntil: null,
      saveFailed: false,
      notice: null,
      noteChange: () => set({ unsaved: get().unsaved + 1 }),
      noteBackup: (now = new Date()) => set({ lastBackupAt: now.toISOString(), unsaved: 0, snoozeUntil: null }),
      snooze: (now = new Date()) => set({ snoozeUntil: new Date(now.getTime() + 2 * 864e5).toISOString() }),
      setRemindDays: (remindDays) => set({ remindDays, snoozeUntil: null }),
      tell: (notice) => set({ notice }),
    }),
    {
      name: "soreloser-device-v1",
      storage: createJSONStorage(() => {
        const store = browserStorage();
        if (!store) return nowhere;
        return {
          getItem: (key) => store.getItem(key),
          removeItem: (key) => store.removeItem(key),
          // Losing a reminder date is harmless, so a full browser never stops the app here.
          setItem: (key, value) => {
            try {
              store.setItem(key, value);
            } catch {
              /* the log's own save reports a full browser */
            }
          },
        };
      }),
      partialize: ({ lastBackupAt, unsaved, remindDays, snoozeUntil }) => ({ lastBackupAt, unsaved, remindDays, snoozeUntil }),
    },
  ),
);

/** Three changes, or any change older than the interval, is worth a nudge. A log with nothing new never nags. */
export function backupDue(state: Pick<DeviceState, "lastBackupAt" | "unsaved" | "remindDays" | "snoozeUntil">, now: Date): boolean {
  if (!state.remindDays || state.unsaved === 0) return false;
  if (state.snoozeUntil && new Date(state.snoozeUntil) > now) return false;
  if (!state.lastBackupAt) return state.unsaved >= 3;
  return now.getTime() - new Date(state.lastBackupAt).getTime() >= state.remindDays * 864e5;
}
