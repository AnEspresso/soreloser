import type { BackupFile } from "./file.ts";

/**
 * Automatic copies, kept by the browser beside the log. They undo a wrong import, a reset or a damaged
 * record. They don't survive clearing the browser's data or losing the phone. Only a saved file does.
 */
export interface Copy {
  key: string;
  file: BackupFile;
}

const DB = "soreloser-copies";
const STORE = "copies";
const KEEP = 10;

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function run<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = db.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } finally {
    db.close();
  }
}

/** One copy a day, replaced as the day goes on, or its own copy when `before` a big change. */
export async function keepCopy(file: BackupFile, before = false): Promise<boolean> {
  if (typeof indexedDB === "undefined" || !file.people.length) return false;
  try {
    const at = new Date(file.savedAt);
    const key = before ? file.savedAt : new Date(at.getFullYear(), at.getMonth(), at.getDate()).toISOString();
    await run("readwrite", (store) => store.put(file, key));
    const keys = (await run("readonly", (store) => store.getAllKeys())) as string[];
    for (const old of keys.sort().slice(0, -KEEP)) await run("readwrite", (store) => store.delete(old));
    return true;
  } catch {
    return false;
  }
}

/** Newest first. */
export async function listCopies(): Promise<Copy[]> {
  if (typeof indexedDB === "undefined") return [];
  try {
    const keys = (await run("readonly", (store) => store.getAllKeys())) as string[];
    const files = await run<BackupFile[]>("readonly", (store) => store.getAll());
    return keys.map((key, index) => ({ key, file: files[index]! })).sort((a, b) => b.file.savedAt.localeCompare(a.file.savedAt));
  } catch {
    return [];
  }
}

/** Asks the browser not to clear the log when space runs low. Safari decides by itself and favors a home-screen app. */
export async function askToKeep(): Promise<boolean | null> {
  try {
    if (!navigator.storage?.persist) return null;
    return (await navigator.storage.persisted()) || (await navigator.storage.persist());
  } catch {
    return null;
  }
}

/** Opened from the home screen, where Safari's rule about clearing sites after 7 unused days doesn't apply. */
export function onHomeScreen(): boolean {
  return matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
}
