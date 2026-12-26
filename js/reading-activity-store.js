import { editorPermit } from "./progress-guard.js";
import { READING_ACTIVITY_STORAGE, activityById } from "./reading-activity-data.js";

const STATUSES = new Set(["unopened", "draft", "completed", "skipped"]);
const SUPPORT = new Set(["A2", "B1", "B2"]);
const ACTIVITY_IDS = new Set(["B1", "B2", "B3", "B4", "B5", "B6", "B7", "B8", "B9", "B10", "B11", "B12"]);

// Only an actual first completion can attest which question was on screen.
// The optional field is part of that record, never filled during a later edit.
export function originalQuestionFor(activity, record) {
  if (!activity || record?.activityId !== activity.id || record.status !== "completed") return null;
  const q = record.originalQuestion;
  if (!Object.hasOwn(record, "originalQuestion")) {
    if (activity.requiresPrior || record.revision !== 1 || record.laterAnswer || !SUPPORT.has(record.supportLevel)) return null;
    return { level: record.supportLevel, text: activity["prompt" + record.supportLevel] };
  }
  if (!isPlainObject(q) || q.version !== 1 || !SUPPORT.has(q.level) ||
      typeof q.hasPrior !== "boolean" || (q.hasPrior && !activity.requiresPrior) ||
      q.activityId !== activity.id || q.contextKey !== record.contextKey ||
      (!record.laterAnswer && q.level !== record.supportLevel)) return null;
  const alternate = activity.requiresPrior && !q.hasPrior && activity["promptWithoutPrior" + q.level];
  const variant = alternate ? "without-prior" : "standard";
  const text = alternate || activity["prompt" + q.level];
  return text && q.variant === variant && q.text === text ? { level: q.level, text } : null;
}

function emptyStore() {
  return {
    version: READING_ACTIVITY_STORAGE.version,
    revision: 0,
    supportLevel: "B1",
    records: {},
    drafts: {},
    future: { journal: null, classroom: null }
  };
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isStringArray(value) {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}

function isRecord(value) {
  if (!isPlainObject(value)) return false;
  if (typeof value.activityId !== "string" || !ACTIVITY_IDS.has(value.activityId)) return false;
  if (!STATUSES.has(value.status)) return false;
  if (typeof value.readingId !== "string" || !value.readingId) return false;
  if (typeof value.contextKey !== "string" || !value.contextKey) return false;
  if (typeof value.originalAnswer !== "string") return false;
  if (!isStringArray(value.originalEvidence)) return false;
  if (!(value.laterAnswer === null || typeof value.laterAnswer === "string")) return false;
  if (!isStringArray(value.laterEvidence)) return false;
  if (!(value.changeReason === null || typeof value.changeReason === "string" || value.changeReason === undefined)) return false;
  if (value.supportLevel != null && !SUPPORT.has(value.supportLevel)) return false;
  if (value.revision != null && !(Number.isInteger(value.revision) && value.revision >= 0)) return false;
  if (value.branchState != null && !isPlainObject(value.branchState)) return false;
  if (value.status === "completed" && !value.originalAnswer.trim()) return false;
  return true;
}

function isDraft(value) {
  return isPlainObject(value)
    && typeof value.answer === "string"
    && isStringArray(value.evidence)
    && (value.changeReason == null || typeof value.changeReason === "string");
}

function recordIdLooksValid(id, record) {
  return typeof id === "string"
    && id.startsWith(record.readingId + "::" + record.activityId + "::")
    && id.length > (record.readingId + "::" + record.activityId + "::").length;
}

export function inspectActivityStore(raw) {
  if (raw == null) return { kind: "empty", store: emptyStore() };
  try {
    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed) || parsed.version !== READING_ACTIVITY_STORAGE.version) {
      return { kind: "damaged", raw };
    }
    if (!Number.isSafeInteger(parsed.revision) || parsed.revision < 0) return { kind: "damaged", raw };
    if (parsed.supportLevel != null && !SUPPORT.has(parsed.supportLevel)) return { kind: "damaged", raw };
    if (!isPlainObject(parsed.records) || !isPlainObject(parsed.drafts)) return { kind: "damaged", raw };
    for (const [id, record] of Object.entries(parsed.records)) {
      if (!isRecord(record) || !recordIdLooksValid(id, record)) return { kind: "damaged", raw };
    }
    for (const draft of Object.values(parsed.drafts)) {
      if (!isDraft(draft)) return { kind: "damaged", raw };
    }
    return {
      kind: "ok",
      store: {
        version: READING_ACTIVITY_STORAGE.version,
        revision: parsed.revision,
        supportLevel: SUPPORT.has(parsed.supportLevel) ? parsed.supportLevel : "B1",
        records: parsed.records,
        drafts: parsed.drafts,
        future: isPlainObject(parsed.future) ? parsed.future : { journal: null, classroom: null }
      }
    };
  } catch {
    return { kind: "damaged", raw };
  }
}

export function createActivityStore(options = {}) {
  const key = options.key ?? READING_ACTIVITY_STORAGE.playerKey;
  const damagedKey = key + READING_ACTIVITY_STORAGE.damagedSuffix;
  const pendingKey = key + "-pending";
  let storage, locks;
  try { storage = options.storage ?? globalThis.localStorage; } catch { /* blocked storage */ }
  try { locks = options.locks === undefined ? globalThis.navigator?.locks : options.locks; } catch { /* unavailable */ }
  // Existing synchronous callers may supply a private in-memory adapter outside
  // a browser. No browser write, including recovery, uses the adapter shortcut.
  const isolated = typeof document === "undefined" && options.storage != null && typeof Storage === "undefined";
  const coordination = typeof locks?.request === "function" ? "web-locks" : isolated ? "revision-only" : "read-only";
  let holding = false;
  let permit;
  function beginEditing() {
    if (typeof window !== "undefined" && coordination === "web-locks") permit = editorPermit(key);
  }

  function read() {
    try {
      if (!isolated && storage.getItem("dorian-gray-readers-journal-v1-erase-all") !== null) return { kind: "unavailable" };
      const raw = storage.getItem(key);
      const pending = isolated ? null : storage.getItem(pendingKey);
      if (pending !== null) return { kind: "unavailable", pending, raw };
      return { ...inspectActivityStore(raw), raw };
    } catch {
      return { kind: "unavailable" };
    }
  }

  async function coordinate(task) {
    if (coordination === "read-only") return { ok: false, reason: "no-lock" };
    if (coordination === "revision-only") return task();
    const claim = permit ?? (typeof window === "undefined" ? null : editorPermit(key));
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    try {
      return await locks.request(key, { mode: "exclusive", signal: controller.signal }, async () => {
        const reason = await claim?.();
        if (reason) return { ok: false, reason };
        holding = true;
        try { return task(); } finally { holding = false; }
      });
    } catch {
      return { ok: false, reason: "lock-failed" };
    } finally { clearTimeout(timer); }
  }

  // The pending slot preserves both versions until the exact bytes are read
  // back. An interrupted or uncertain commit blocks every new browser writer.
  function commit(before, payload) {
    const raw = JSON.stringify(payload);
    const checked = inspectActivityStore(raw);
    if (checked.kind !== "ok") return { ok: false, reason: "invalid" };
    const pending = JSON.stringify({ version: 1, before, after: raw });
    try {
      if (!isolated) {
        storage.setItem(pendingKey, pending);
        if (storage.getItem(pendingKey) !== pending || storage.getItem(key) !== before) throw Error();
      }
      storage.setItem(key, raw);
      if (storage.getItem(key) !== raw) throw Error();
      if (!isolated) {
        if (storage.getItem(pendingKey) !== pending) throw Error();
        storage.removeItem(pendingKey);
        if (storage.getItem(pendingKey) !== null) throw Error();
      }
      return { ok: true, store: checked.store, raw };
    } catch {
      // A quota failure may leave the original intact. Remove only our own
      // intent if that exact original can still be verified.
      try {
        if (!isolated && storage.getItem(key) === before && storage.getItem(pendingKey) === pending) {
          storage.removeItem(pendingKey);
        }
      } catch { /* the pending marker stays in place */ }
      return { ok: false, reason: "write-failed" };
    }
  }

  function write(next, expectedRevision) {
    if (!isolated && !holding) return { ok: false, reason: "no-lock" };
    const current = read();
    if (current.kind === "damaged" && isolated) {
      try { storage.setItem(damagedKey, current.raw); } catch { /* preserve original */ }
    }
    if (!current.store) return { ok: false, reason: current.kind };
    const expected = isPlainObject(expectedRevision) ? expectedRevision.revision : expectedRevision;
    if ((expected != null && current.store.revision !== expected) ||
        (isPlainObject(expectedRevision) && expectedRevision.raw !== current.raw)) {
      return { ok: false, reason: "stale", store: current.store };
    }
    return commit(current.raw, {
      ...current.store,
      revision: current.store.revision + 1,
      supportLevel: next.supportLevel ?? current.store.supportLevel,
      records: next.records ?? current.store.records,
      drafts: next.drafts ?? current.store.drafts
    });
  }

  function recoverDamaged(expectedRaw) {
    function recover() {
      const current = read();
      if (current.kind !== "damaged" || (expectedRaw !== undefined && expectedRaw !== current.raw)) {
        return { ok: false, reason: "stale" };
      }
      try {
        const previous = storage.getItem(damagedKey);
        if (previous !== null && previous !== current.raw) return { ok: false, reason: "backup-exists" };
        storage.setItem(damagedKey, current.raw);
        if (storage.getItem(damagedKey) !== current.raw) throw Error();
      } catch { return { ok: false, reason: "write-failed" }; }
      return commit(current.raw, { ...emptyStore(), revision: 1 });
    }
    return isolated ? recover() : coordinate(recover);
  }

  function verifyPending(expected, discardBefore = false) {
    return coordinate(() => {
      const current = read();
      if (current.pending !== expected) return { ok: false, reason: "stale" };
      try {
        const transaction = JSON.parse(expected);
        const reject = { ok: false, reason: "unverified" };
        if (transaction.version !== 1 || typeof transaction.after !== "string" ||
            !(typeof transaction.before === "string" || transaction.before === null) ||
            (current.raw !== transaction.after && current.raw !== transaction.before)) return reject;
        // Only acknowledge bytes already written. Never replay a pending
        // payload over the last good version, or certify missing records.
        const prev = inspectActivityStore(transaction.before);
        const next = inspectActivityStore(transaction.after);
        if (next.kind !== "ok") return reject;
        const b = next.store;
        if (prev.kind === "damaged") {
          if (current.raw !== transaction.after || storage.getItem(damagedKey) !== transaction.before || b.revision !== 1 ||
              Object.keys(b.records).length || Object.keys(b.drafts).length) return reject;
        } else {
          const a = prev.store;
          if (!a || b.revision !== a.revision + 1) return reject;
          let changed = Number(b.supportLevel !== a.supportLevel);
          for (const section of ["drafts", "records"]) {
            if (Object.keys(a[section]).some(id => !Object.hasOwn(b[section],id))) return reject;
            for (const id of Object.keys(b[section])) {
              if (JSON.stringify(a[section][id]) !== JSON.stringify(b[section][id])) changed++;
            }
          }
          if (changed > 1) return reject;
        }
        if (storage.getItem(pendingKey) !== expected || storage.getItem(key) !== current.raw) return reject;
        if (discardBefore && current.raw !== transaction.before) return reject;
        if (current.raw === transaction.before && !discardBefore) {
          const text = [];
          for (const group of ["records","drafts"]) {
            for (const [id, item] of Object.entries(b[group])) {
              if (JSON.stringify(item) !== JSON.stringify(prev.store[group][id])) {
                text.push(item.answer, item.originalAnswer, item.laterAnswer, item.changeReason);
              }
            }
          }
          return { ok: false, reason: "before", text: text.filter(x => typeof x === "string").join("\n") };
        }
        storage.removeItem(pendingKey);
        const result = read();
        return { ok: ["ok", "empty"].includes(result.kind) && result.raw === current.raw };
      } catch { return { ok: false, reason: "unverified" }; }
    });
  }

  return {
    key, pendingKey, damagedKey, read, write, coordinate, beginEditing, verifyPending, recoverDamaged, emptyStore, coordination,
    writeCoordinated: (next, expected) => coordinate(() => write(next, expected))
  };
}

function latestStore(storeApi) {
  const current = storeApi.read();
  if (current.kind !== "ok" && current.kind !== "empty") return current;
  return current;
}

export function saveDraft(storeApi, recordId, draft, expectedRevision) {
  const current = latestStore(storeApi);
  if (current.kind !== "ok" && current.kind !== "empty") return { ok: false, reason: current.kind };
  const drafts = {
    ...current.store.drafts,
    [recordId]: {
      answer: draft.answer ?? "",
      evidence: Array.isArray(draft.evidence) ? draft.evidence.slice() : [],
      changeReason: typeof draft.changeReason === "string" ? draft.changeReason : (current.store.drafts[recordId]?.changeReason ?? ""),
      updatedAt: new Date().toISOString()
    }
  };
  return storeApi.write({ ...current.store, drafts }, expectedRevision ?? current.store.revision);
}

export function completeRecord(storeApi, recordId, input, expectedRevision) {
  const current = latestStore(storeApi);
  if (current.kind !== "ok" && current.kind !== "empty") return { ok: false, reason: current.kind };
  if (!String(input.answer ?? "").trim()) return { ok: false, reason: "empty-answer" };
  const existing = current.store.records[recordId];
  const now = new Date().toISOString();
  let record;
  if (!existing || existing.status !== "completed") {
    record = {
      readingId: input.readingId,
      activityId: input.activityId,
      contextKey: input.contextKey,
      status: "completed",
      supportLevel: input.supportLevel,
      originalAnswer: input.answer,
      originalEvidence: input.evidence.slice(),
      laterAnswer: null,
      laterEvidence: [],
      changeReason: null,
      branchState: input.branchState,
      updatedAt: now,
      revision: (existing?.revision ?? 0) + 1
    };
    if (input.question) {
      record.originalQuestion = { ...input.question };
      if (!originalQuestionFor(activityById(input.activityId), record)) return { ok: false, reason: "invalid-question" };
    }
  } else {
    record = {
      ...existing,
      laterAnswer: input.answer,
      laterEvidence: input.evidence.slice(),
      changeReason: input.changeReason ?? existing.changeReason ?? null,
      supportLevel: input.supportLevel,
      updatedAt: now,
      revision: (existing.revision ?? 0) + 1
    };
  }
  const records = { ...current.store.records, [recordId]: record };
  return storeApi.write({ ...current.store, records }, expectedRevision ?? current.store.revision);
}

export function skipRecord(storeApi, recordId, input, expectedRevision) {
  const current = latestStore(storeApi);
  if (current.kind !== "ok" && current.kind !== "empty") return { ok: false, reason: current.kind };
  const existing = current.store.records[recordId];
  const record = existing?.status === "completed"
    ? { ...existing, skippedAfterCompletion: true, updatedAt: new Date().toISOString() }
    : {
        readingId: input.readingId,
        activityId: input.activityId,
        contextKey: input.contextKey,
        status: "skipped",
        supportLevel: input.supportLevel,
        originalAnswer: "",
        originalEvidence: [],
        laterAnswer: null,
        laterEvidence: [],
        changeReason: null,
        branchState: input.branchState,
        updatedAt: new Date().toISOString(),
        revision: 1
      };
  return storeApi.write({ ...current.store, records: { ...current.store.records, [recordId]: record } }, expectedRevision ?? current.store.revision);
}

function coordinate(storeApi, task) {
  if (typeof storeApi.coordinate === "function") return storeApi.coordinate(task);
  return Promise.resolve(task());
}

export function saveDraftCoordinated(storeApi, recordId, draft, expectedRevision) {
  return coordinate(storeApi, () => saveDraft(storeApi, recordId, draft, expectedRevision));
}

export function completeRecordCoordinated(storeApi, recordId, input, expectedRevision) {
  return coordinate(storeApi, () => completeRecord(storeApi, recordId, input, expectedRevision));
}

export function skipRecordCoordinated(storeApi, recordId, input, expectedRevision) {
  return coordinate(storeApi, () => skipRecord(storeApi, recordId, input, expectedRevision));
}

export function writeSupportCoordinated(storeApi, supportLevel, expectedRevision) {
  return coordinate(storeApi, () => {
    const current = storeApi.read();
    if (current.kind !== "ok" && current.kind !== "empty") return { ok: false, reason: current.kind };
    return storeApi.write({ ...current.store, supportLevel }, expectedRevision ?? current.store.revision);
  });
}
