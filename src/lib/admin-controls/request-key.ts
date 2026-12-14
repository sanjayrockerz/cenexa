const fallbackKeys = new Map<string, string>();

function createUuid(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) return crypto.randomUUID();
  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16);
    return (char === "x" ? random : (random & 0x3) | 0x8).toString(16);
  });
}

/** Keep an in-flight financial request key through reloads so a retry replays the same server transaction. */
export function getPersistentRequestKey(storageKey: string): string {
  if (typeof window === "undefined") throw new Error("A browser session is required to submit this financial request.");
  try {
    const existing = window.sessionStorage.getItem(storageKey);
    if (existing) return existing;
    const next = createUuid();
    window.sessionStorage.setItem(storageKey, next);
    return next;
  } catch {
    const existing = fallbackKeys.get(storageKey);
    if (existing) return existing;
    const next = createUuid();
    fallbackKeys.set(storageKey, next);
    return next;
  }
}

export function clearPersistentRequestKey(storageKey: string): void {
  fallbackKeys.delete(storageKey);
  if (typeof window === "undefined") return;
  try { window.sessionStorage.removeItem(storageKey); } catch { /* the in-memory key was cleared */ }
}
