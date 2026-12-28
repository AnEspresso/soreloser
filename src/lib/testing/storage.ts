/** A stand-in for the browser's storage, for tests that run in Node. Import it before the store. */
export const saved = new Map<string, string>();
export const limit = { bytes: Infinity };

const storage = {
  getItem: (key: string) => saved.get(key) ?? null,
  setItem: (key: string, value: string) => {
    let size = value.length;
    for (const [other, text] of saved) if (other !== key) size += text.length;
    if (size > limit.bytes) throw new DOMException("full", "QuotaExceededError");
    saved.set(key, String(value));
  },
  removeItem: (key: string) => void saved.delete(key),
  clear: () => saved.clear(),
  key: (index: number) => [...saved.keys()][index] ?? null,
  get length() {
    return saved.size;
  },
} satisfies Storage;

Object.defineProperty(globalThis, "localStorage", { value: storage, configurable: true, writable: true });
