import { STORAGE_KEY } from "./game-state.js";

// Per-slot records contain only random writer tokens. Some browser
// processes can still read their old localStorage cache after a Web Lock
// changes hands. IndexedDB serializes readwrite transactions across tabs.
export async function writerToken(slot, expected, database = slot) {
  const update = expected !== undefined;
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open(database + "-coordination", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("writers");
    open.onerror = () => reject(open.error);
    open.onblocked = () => {
      open.onsuccess = () => open.result.close();
      reject(new Error("Cannot open the writer token"));
    };
    open.onsuccess = () => resolve(open.result);
  });
  try {
    const next = update ? crypto.randomUUID() : null;
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("writers", update ? "readwrite" : "readonly");
      const store = tx.objectStore("writers");
      const get = store.get(slot);
      let result;
      get.onsuccess = () => {
        const token = get.result ?? null;
        if (!update) result = token;
        else if (token === expected) {
          store.put(next, slot);
          result = next;
        }
      };
      // undefined on mismatch. Never let a tab write before commit.
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}

// Bind a draft to the generation visible when editing began. Reuse the
// existing progress coordinator, never put text or reading data in it.
// Claim inside the slot's Web Lock, before inspecting and writing localStorage.
// Idle reads of another tab must not silently renew an open editor's permit.
export function editorPermit(slot) {
  const read = writerToken(slot, undefined, STORAGE_KEY)
    .then(value => ({ value }), () => null);
  return async () => {
    const seen = await read;
    if (!seen) return "no-lock";
    try {
      const next = await writerToken(slot, seen.value, STORAGE_KEY);
      if (next === undefined) return "stale";
      seen.value = next;
      return null;
    } catch { return "no-lock"; }
  };
}
