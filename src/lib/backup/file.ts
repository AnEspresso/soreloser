import { APP_NAME } from "../../app.ts";
import { pickPerson, readParked, readPerson, type Person, type PersonData } from "../fitness/people.ts";

export interface BackupPerson {
  /** Missing in backups from before the app had profiles. */
  id?: string;
  name: string;
  data: PersonData;
}

export interface BackupFile {
  app: string;
  version: 2;
  savedAt: string;
  people: BackupPerson[];
}

/** Everyone on this phone, in one file. */
export function makeBackup(state: PersonData & { personId: string; people: Person[] }, now = new Date()): BackupFile {
  const people = state.people.flatMap((person): BackupPerson[] => {
    const data = person.id === state.personId ? pickPerson(state) : readParked(person.id);
    return data?.profile ? [{ id: person.id, name: person.name, data }] : [];
  });
  return { app: APP_NAME, version: 2, savedAt: now.toISOString(), people };
}

/** The people in a backup, or null when the file isn't one. Also reads the older one-person files. */
export function readBackup(raw: unknown): BackupPerson[] | null {
  if (!raw || typeof raw !== "object") return null;
  const file = raw as Partial<BackupFile>;
  if (!Array.isArray(file.people)) {
    const data = readPerson(raw);
    return data?.profile ? [{ name: data.profile.name, data }] : null;
  }
  const people: BackupPerson[] = [];
  for (const item of file.people) {
    const data = readPerson(item?.data);
    // One bad log means the file is damaged. Half an import would look like a whole one.
    if (!data?.profile) return null;
    people.push({ id: typeof item.id === "string" ? item.id : undefined, name: data.profile.name || (typeof item.name === "string" ? item.name : ""), data });
  }
  return people.length ? people : null;
}

export type SaveResult = "shared" | "downloaded" | "cancelled";

function day(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

/**
 * On an iPhone this opens the share sheet, where Save to Files can put it in iCloud Drive. A web page
 * can't write a file there by itself. Where files can't be shared, it downloads instead.
 */
export async function saveBackup(file: BackupFile): Promise<SaveResult> {
  const name = `${APP_NAME.toLowerCase()}-backup-${day(new Date(file.savedAt))}.json`;
  const text = JSON.stringify(file);
  const shared = new File([text], name, { type: "application/json" });
  if (navigator.canShare?.({ files: [shared] })) {
    try {
      await navigator.share({ files: [shared] });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return "cancelled";
      // Some browsers say they can share a file and then refuse this kind. Fall through to a download.
    }
  }
  const url = URL.createObjectURL(shared);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return "downloaded";
}
