import { editorPermit } from "./progress-guard.js";
export const JOURNAL_STORAGE = Object.freeze({
  version: 1,
  playerKey: "dorian-gray-readers-journal-v1",
  qaKey: "dorian-gray-readers-journal-qa-v1",
  damagedSuffix: "-unreadable"
});

const LINK_TYPES = new Set(["reading", "chapter", "scene", "character", "quotation", "portrait"]);
const STATUSES = new Set(["draft", "saved", "deleted"]);
const CHAPTERS = new Set(["chapter-1", "chapter-2", "chapter-3", "chapter-4", "chapter-5", "chapter-6"]);
const CHARACTERS = new Set(["dorian", "basil", "henry", "sibyl"]);
const PORTRAITS = new Set(["stage-0", "stage-1", "stage-2", "stage-3", "stage-4", "stage-5", "stage-6"]);

function emptyStore() {
  return { schemaVersion: JOURNAL_STORAGE.version, revision: 0, notes: {}, drafts: {} };
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function validId(value) {
  return typeof value === "string" && value.trim().length > 0 && value.length <= 2000;
}

function validStoryContext(context) {
  if (!isPlainObject(context)) return false;
  const optionalStrings = ["sceneId", "chapterId", "sibylOutcome", "basilOutcome", "chapterSixOutcome", "portraitStageUnlock", "yellowBookResponse", "basilSuspicion"];
  if (!optionalStrings.every((field) => context[field] == null || typeof context[field] === "string")) return false;
  if (context.skipSensitive != null && typeof context.skipSensitive !== "boolean") return false;
  return true;
}

export function isJournalNote(id, note) {
  if (!isPlainObject(note)) return false;
  if (note.schemaVersion !== 1) return false;
  if (!validId(id) || note.id !== id) return false;
  if (!validId(note.readingId)) return false;
  if (typeof note.text !== "string") return false;
  if (!LINK_TYPES.has(note.linkType)) return false;
  if (note.linkedObjectId != null && typeof note.linkedObjectId !== "string") return false;
  if (!validStoryContext(note.storyContext)) return false;
  if (!STATUSES.has(note.status)) return false;
  if (!Number.isSafeInteger(note.revision) || note.revision < 1) return false;
  if (note.privacy !== "private") return false;
  if (note.exportSelected !== false && note.exportSelected !== true) return false;
  if (typeof note.createdAt !== "string" || typeof note.updatedAt !== "string") return false;
  if (note.status === "saved" && !note.text.trim()) return false;
  if (note.linkType === "chapter" && !CHAPTERS.has(note.linkedObjectId)) return false;
  if (note.linkType === "character" && !CHARACTERS.has(note.linkedObjectId)) return false;
  if (note.linkType === "portrait" && !PORTRAITS.has(note.linkedObjectId)) return false;
  return true;
}

export function inspectJournalStore(raw) {
  if (raw === null) return { kind: "empty", store: emptyStore() };
  try {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed) || parsed.schemaVersion !== JOURNAL_STORAGE.version) return { kind: "damaged", raw };
    if (!Number.isSafeInteger(parsed.revision) || parsed.revision < 0) return { kind: "damaged", raw };
    if (!isPlainObject(parsed.notes) || !isPlainObject(parsed.drafts)) return { kind: "damaged", raw };
    for (const [id, note] of Object.entries(parsed.notes)) {
      if (!isJournalNote(id, note)) return { kind: "damaged", raw };
    }
    for (const [id, draft] of Object.entries(parsed.drafts)) {
      if (!validId(id) || typeof draft !== "string") return { kind: "damaged", raw };
    }
    return {
      kind: "ok",
      store: {
        schemaVersion: JOURNAL_STORAGE.version,
        revision: parsed.revision,
        notes: parsed.notes,
        drafts: parsed.drafts
      }
    };
  } catch {
    return { kind: "damaged", raw };
  }
}

export function storesMatch(expected, actual) {
  return JSON.stringify(expected) === JSON.stringify(actual);
}

function cloneStore(store) {
  return JSON.parse(JSON.stringify(store));
}

// The journal remains schema v1. A separate exact copy detects a later
// truncation. A pending record survives an interrupted write or rollback.
// Only verified bytes under the journal's exclusive lock can clear it.
const VERIFY_PRIMARY = Symbol("verify journal primary");
const uncertainResult = () => ({ ok: false, reason: "uncertain-storage", outcome: "uncertain" });

function browserStorage() {
  try { return globalThis.localStorage; } catch { return null; }
}

function browserLocks() {
  try { return globalThis.navigator?.locks; } catch { return null; }
}

function readable(value) {
  return value.kind === "ok" || value.kind === "empty";
}

function consistentCopy(raw, mirror) {
  if (mirror == null || mirror === raw) return true;
  const before = inspectJournalStore(mirror);
  const after = inspectJournalStore(raw);
  if (before.kind !== "ok" || after.kind !== "ok") return false;
  // Older clients could append a draft without increasing the revision.
  // Never infer that a missing or changed record was such an append.
  return after.store.revision === before.store.revision &&
    storesMatch(before.store.notes, after.store.notes) &&
    Object.keys(after.store.drafts).length > Object.keys(before.store.drafts).length &&
    Object.entries(before.store.drafts).every(([id, value]) => after.store.drafts[id] === value);
}

function transaction(raw) {
  try {
    const value = JSON.parse(raw);
    if (value?.version !== 1 || typeof value.next !== "string" ||
        !(value.previous === null || typeof value.previous === "string")) return null;
    const previous = inspectJournalStore(value.previous);
    const next = inspectJournalStore(value.next);
    if (!readable(previous) || next.kind !== "ok" ||
        next.store.revision !== previous.store.revision + 1) return null;
    // A single commit saves one draft OR one note and consumes only
    // that note's own draft. A valid JSON subset is not a valid recovery.
    const a = previous.store, b = next.store;
    const changes = (x, y) => [...new Set([...Object.keys(x), ...Object.keys(y)])]
      .filter(id => !storesMatch(x[id], y[id]));
    const notes = changes(a.notes, b.notes);
    const drafts = changes(a.drafts, b.drafts);
    if (notes.length > 1 || drafts.length > 1) return null;
    if (notes.length && !Object.hasOwn(b.notes, notes[0])) return null;
    if (drafts.length && (notes.length
      ? drafts[0] !== notes[0] || Object.hasOwn(b.drafts, drafts[0])
      : !Object.hasOwn(b.drafts, drafts[0]))) return null;
    return value;
  } catch { return null; }
}

export function createJournalStore(options = {}) {
  const storage = options.storage ?? browserStorage();
  const key = options.key ?? JOURNAL_STORAGE.playerKey;
  const locks = options.locks === undefined ? browserLocks() : options.locks;
  const pendingKey = key + "-pending-v1";
  const mirrorKey = key + "-verified-v1";
  const eraseKey = key + "-erase";
  const allKey = key + "-erase-all";
  let locked = false;
  const editors = new WeakMap();
  function beginEditing(store) {
    if (store && typeof window !== "undefined" && locks?.request) editors.set(store, editorPermit(key));
  }

  function readRaw(name = key) {
    try { return { ok: true, raw: storage.getItem(name) }; }
    catch { return { ok: false, reason: "unavailable" }; }
  }

  function matches(name, expected) {
    const value = readRaw(name);
    return value.ok && value.raw === expected;
  }

  function replace(name, bytes) {
    try {
      if (bytes === null) storage.removeItem(name);
      else storage.setItem(name, bytes);
    } catch { return false; }
    return matches(name, bytes);
  }

  function snapshot() {
    if (!matches(eraseKey, null) || !matches(allKey, null)) return null;
    const before = readRaw(pendingKey);
    const main = readRaw();
    const mirror = readRaw(mirrorKey);
    const after = readRaw(pendingKey);
    if (![before, main, mirror, after].every(item => item.ok)) return null;
    if (before.raw !== after.raw) return null;
    return { current: main.raw, verified: mirror.raw, pending: after.raw };
  }

  function read(mode) {
    if (mode === VERIFY_PRIMARY) {
      const current = readRaw();
      return current.ok ? inspectJournalStore(current.raw) : { kind: "unavailable" };
    }
    const data = snapshot();
    if (!data) return { kind: "unavailable" };
    if (data.pending !== null) return { kind: "uncertain-storage" };
    const inspected = inspectJournalStore(data.current);
    if (inspected.kind === "damaged") return inspected;
    if (!consistentCopy(data.current, data.verified)) return { kind: "uncertain-storage" };
    return inspected;
  }

  function finish(marker, raw) {
    if (!matches(pendingKey, marker) || !matches(key, raw)) return false;
    if (!matches(mirrorKey, raw) && !replace(mirrorKey, raw)) return false;
    return matches(key, raw) && matches(pendingKey, marker) && replace(pendingKey, null);
  }

  function write(next, expectedRevision, base) {
    if (!locked) return { ok: false, reason: "no-lock" };
    const data = snapshot();
    if (!data) return { ok: false, reason: "unavailable" };
    if (data.pending !== null || !consistentCopy(data.current, data.verified)) return uncertainResult();
    const current = inspectJournalStore(data.current);
    if (!readable(current)) return { ok: false, reason: current.kind };
    if (current.store.revision !== expectedRevision || !storesMatch(base, current.store)) {
      return { ok: false, reason: "stale", store: current.store };
    }
    const payload = {
      ...JSON.parse(data.current ?? "{}"),
      schemaVersion: JOURNAL_STORAGE.version,
      revision: expectedRevision + 1,
      notes: next.notes,
      drafts: next.drafts
    };
    const bytes = JSON.stringify(payload);
    const intended = inspectJournalStore(bytes);
    if (intended.kind !== "ok") return { ok: false, reason: "invalid" };
    const marker = JSON.stringify({ version: 1, previous: data.current, next: bytes });
    if (!replace(pendingKey, marker)) {
      return matches(pendingKey, null) ? { ok: false, reason: "write-failed", outcome: "not-written" } : uncertainResult();
    }
    if (!matches(key, data.current)) return uncertainResult();
    let written = false;
    let verified = false;
    try {
      storage.setItem(key, bytes);
      written = true;
      const check = options.verifyRead ? options.verifyRead() : api.read(VERIFY_PRIMARY);
      verified = check.kind === "ok" && storesMatch(intended.store, check.store) && matches(key, bytes);
    } catch { /* The write may have happened. Verify the rollback below. */ }
    if (!verified) {
      // No other cooperating writer can enter during this lock. Never erase
      // an unrelated later revision from an older client.
      const currentValue = readRaw();
      if (!currentValue.ok || !matches(pendingKey, marker)) return uncertainResult();
      const observed = inspectJournalStore(currentValue.raw);
      if (currentValue.raw !== data.current && observed.kind === "ok") {
        const part = observed.store;
        // A partial copy contains only entries from the intended write.
        // Leave an unrelated edit intact, even at the same revision.
        if (part.revision !== payload.revision || ["notes", "drafts"].some(field =>
          Object.entries(part[field]).some(([id, value]) => !storesMatch(payload[field][id], value)))) return uncertainResult();
      }
      if (!replace(key, data.current) || !matches(mirrorKey, data.verified) ||
          !matches(pendingKey, marker) || !replace(pendingKey, null)) return uncertainResult();
      return written ? { ok: false, reason: "write-restored", outcome: "restored" }
        : { ok: false, reason: "write-failed", outcome: "not-written" };
    }
    if (!finish(marker, bytes)) return uncertainResult();
    return { ok: true, store: intended.store, outcome: "verified" };
  }

  async function coordinate(task, opened) {
    if (!locks || typeof locks.request !== "function") return { ok: false, reason: "no-lock" };
    const claim = editors.get(opened) ?? (typeof window === "undefined" ? null : editorPermit(key));
    try {
      return await locks.request(key, { mode: "exclusive" }, async () => {
        const reason = await claim?.();
        if (reason) return { ok: false, reason };
        locked = true;
        try { return task(); } finally { locked = false; }
      });
    } catch { return { ok: false, reason: "lock-failed" }; }
  }

  // Explicit rescue only. If the primary is partial, damaged or different,
  // export all bytes rather than guessing which records should win.
  function rescue() {
    const data = snapshot();
    if (!data) return null;
    const pending = transaction(data.pending);
    const canConfirm = Boolean(pending && data.current !== null &&
      (data.verified === null || data.verified === pending.previous || data.verified === pending.next) &&
      (data.current === pending.previous || data.current === pending.next));
    return { ...data, canConfirm };
  }

  function confirmRecovery(expected) {
    return coordinate(() => {
      const data = rescue();
      if (!data?.canConfirm || !storesMatch(data, expected)) return uncertainResult();
      return finish(data.pending, data.current) ? { ok: true, outcome: "verified" } : uncertainResult();
    });
  }

  // An erase never enters the rollback log. Only a text-free intent survives.
  function scrub(id, base, retry = false) {
    if (!locked || !matches(allKey, null) || !matches(pendingKey, null) ||
        !matches(key + JOURNAL_STORAGE.damagedSuffix, null)) return uncertainResult();
    const raw = readRaw(), mirror = readRaw(mirrorKey), intent = readRaw(eraseKey);
    if (!raw.ok || !mirror.ok || !intent.ok) return uncertainResult();
    const current = inspectJournalStore(raw.raw).store;
    if (!current || (base && !storesMatch(current, base))) return uncertainResult();
    let revision = current.revision + 1;
    if (retry) {
      // Retry only after explicit confirmation and only for this exact transition.
      const saved = JSON.parse(intent.raw);
      if (!saved || saved.id !== id || !Number.isSafeInteger(saved.revision)) return uncertainResult();
      revision = saved.revision;
    } else if (intent.raw !== null || !consistentCopy(raw.raw, mirror.raw)) return uncertainResult();
    if (id !== null && (!validId(id) || !Object.hasOwn(current.notes, id))) return uncertainResult();
    function clean(bytes) {
      const data = JSON.parse(bytes);
      if (!data || ![revision - 1, revision].includes(data.revision)) return null;
      data.revision = revision;
      for (const note of Object.values(data.notes)) {
        if (note.id !== id && note.status !== "deleted") continue;
        note.status = "deleted";
        note.text = "";
        note.exportSelected = false;
        delete data.drafts[note.id];
      }
      return JSON.stringify(data);
    }
    const bytes = clean(raw.raw);
    if (!bytes || !Number.isSafeInteger(revision) ||
        (!consistentCopy(raw.raw, mirror.raw) && clean(mirror.raw) !== bytes)) return uncertainResult();
    const marker = JSON.stringify({ id, revision });
    if (!(retry ? matches(eraseKey, marker) : replace(eraseKey, marker)) ||
        !matches(key, raw.raw) || !replace(key, bytes) || !replace(mirrorKey, bytes) ||
        !matches(key, bytes) || !replace(eraseKey, null)) return uncertainResult();
    return { ok: true, store: inspectJournalStore(bytes).store };
  }

  function privateSnapshot(activity) {
    const keys = [key, mirrorKey, pendingKey, eraseKey, key + JOURNAL_STORAGE.damagedSuffix,
      activity.key, activity.pendingKey, activity.damagedKey, allKey];
    return keys.map(name => [name, storage.getItem(name)]);
  }

  function eraseAll(activity, expected) {
    return coordinate(() => activity.coordinate(() => {
      const entries = privateSnapshot(activity);
      if (!storesMatch(entries, expected)) return { ok: false, reason: "stale" };
      const blank = (name, data) => {
        let old;
        try { old = JSON.parse(storage.getItem(name)); } catch { /* explicitly includes damaged copies */ }
        if (Number.isSafeInteger(old?.revision)) data.revision = old.revision;
        if ("supportLevel" in data && ["A2","B1","B2"].includes(old?.supportLevel)) data.supportLevel = old.supportLevel;
        data.revision++;
        if (!Number.isSafeInteger(data.revision) || data.revision < 1) throw Error();
        return JSON.stringify(data);
      };
      const journal = blank(key, emptyStore());
      const answers = blank(activity.key, activity.emptyStore());
      if (!replace(allKey, "pending")) return uncertainResult();
      const values = new Map([[key, journal], [mirrorKey, journal], [activity.key, answers]]);
      for (const [name] of entries) {
        if (name !== allKey && !replace(name, values.get(name) ?? null)) return uncertainResult();
      }
      if (!entries.every(([name]) => name === allKey || matches(name, values.get(name) ?? null)) ||
          !replace(allKey, null)) return uncertainResult();
      return { ok: true };
    }));
  }

  const api = {
    eraseKey, allKey, privateSnapshot, eraseAll, scrub,
    key, pendingKey, mirrorKey, read, readRaw, write, coordinate, beginEditing, rescue, confirmRecovery, emptyStore,
    isUncertain: () => read().kind === "uncertain-storage",
    coordination: locks?.request ? "web-locks" : "no-lock"
  };
  return api;
}

function mutateJournal(api, expectedRevision, change, opened) {
  return api.coordinate(() => {
    const current = api.read();
    if (!readable(current)) return current.kind === "uncertain-storage" ? uncertainResult() : { ok: false, reason: current.kind };
    if ((expectedRevision != null && current.store.revision !== expectedRevision) ||
        (opened && !storesMatch(opened, current.store))) {
      return { ok: false, reason: "stale", store: current.store };
    }
    const next = change(current.store);
    if (!next) return { ok: false, reason: "invalid" };
    const deleted = Object.values(next.notes).find(n => n.status === "deleted" && current.store.notes[n.id]?.status !== "deleted");
    if (deleted) return api.scrub(deleted.id, current.store);
    return api.write(next, current.store.revision, current.store);
  }, opened);
}

export async function saveJournalNote(api, note, expectedRevision, opened) {
  const result = await mutateJournal(api, expectedRevision, current => {
    if (!note || !isJournalNote(note.id, note)) return null;
    if (current.notes[note.id]?.status === "deleted") return null;
    const notes = { ...current.notes, [note.id]: note };
    const drafts = { ...current.drafts };
    delete drafts[note.id];
    return { notes, drafts };
  }, opened);
  return result.ok ? result : { ...result, draft: note };
}

export async function saveJournalDraft(api, draftId, text, expectedRevision) {
  return mutateJournal(api, expectedRevision, current => current.notes[draftId]?.status === "deleted" ? null : ({
    notes: current.notes, drafts: { ...current.drafts, [draftId]: String(text ?? "") }
  }));
}

export { emptyStore, cloneStore };
