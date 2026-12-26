import { writerToken } from "./progress-guard.js";
import { STORAGE_KEY as current, LEGACY_STORAGE_KEY as legacy } from "./game-state.js";
import { inspectProgress, decodeProgress } from "./progress-validation.js";

// One shared reading slot. Do not mix future assignments with this namespace.
const previous = current + "-previous";
const damaged = current + "-unreadable";
export const progressKeys = [current, legacy, previous, damaged];

function snapshot(storage) {
  return Object.fromEntries(progressKeys.map(key => [key, storage.getItem(key)]));
}

const same = (a, b) => progressKeys.every(key => a[key] === b[key]);

export function readProgress(storage) {
  try {
    const slots = snapshot(storage ?? window.localStorage);
    const raw = slots[current] ?? slots[legacy];
    const main = decodeProgress(raw);
    const backup = decodeProgress(slots[previous]).state ?? decodeProgress(slots[legacy]).state;
    // Do not silently roll back to v1 when a more recent slot has disappeared.
    if (slots[current] === null && slots[previous] !== null) {
      return { kind: "missing", slots, backup, raw: slots[previous] };
    }
    return { ...main, slots, raw, backup };
  } catch {
    return { kind: "unavailable" };
  }
}

// Queue the token read as soon as the reader accepts a snapshot, before
// any decisions. Passive storage/focus checks must never advance this token.
export function openProgress() {
  const base = readProgress();
  if (base.slots && navigator.locks?.request) {
    base.token = navigator.locks.request(current, async () => {
      try {
        const value = await writerToken(current);
        return { value, stale: changedSince(base, readProgress()) };
      } catch {
        return null;
      }
    }).catch(() => null);
  }
  return base;
}

export function changedSince(base, latest) {
  return !base.slots || !latest.slots || !same(base.slots, latest.slots);
}

function plan(base, state, mode) {
  if (!inspectProgress(state).state) throw new Error("Invalid progress");
  const steps = [];
  if (mode === "restore" || mode === "restart") {
    // The user explicitly confirmed replacement. Keep the unreadable bytes
    // separate: they must never rotate into the last known good backup.
    if (!base.state && base.raw !== null && base.kind !== "missing") {
      steps.push([damaged, base.raw]);
    } else if (mode === "restart") {
      steps.push([damaged, null]);
    }
  } else if (base.state) {
    // Retain original v2 data too when assigning its first revision.
    if (mode !== "manual" || base.kind === "legacy" || !JSON.parse(base.raw).revision) {
      steps.push([previous, base.raw]);
    }
  } else if (base.kind !== "empty") {
    throw new Error("Cannot replace unreadable progress");
  }

  const revision = crypto.randomUUID();
  const raw = JSON.stringify({ ...state, revision, updatedAt: new Date().toISOString() });
  if (!decodeProgress(raw).state || JSON.parse(raw).revision !== revision) {
    throw new Error("Cannot encode progress");
  }
  steps.push([current, raw]);
  if (mode === "restart") steps.push([previous, null], [legacy, null]);
  return steps;
}

// A pending write owns its expected snapshot. If setItem succeeded but
// verification failed, retry may recognise exactly its own unfinished step.
// A different revision (including a new story at the same scene) always wins.
export function pendingWrite(base, state, mode) {
  let expected = base.slots;
  let token = base.token;
  let steps;
  let uncertain;
  async function writeLocked(getStorage) {
    const storage = getStorage();
    const actual = snapshot(storage);
    if (uncertain && same(actual, uncertain)) {
      expected = uncertain;
      steps.shift();
    }
    uncertain = null;
    if (!expected || !same(actual, expected)) return { kind: "conflict" };
    steps ??= plan(base, state, mode);
    if (token) {
      const seen = await token;
      if (!seen) {
        // Retry may re-read a token that was unavailable at startup. Never
        // discard an observed token on a later read or write failure.
        token = writerToken(current).then(value => ({ value }), () => null);
        throw new Error("Cannot check writer token");
      }
      if (seen.stale) return { kind: "conflict" };
      const next = await writerToken(current, seen.value);
      if (next === undefined) return { kind: "conflict" };
      token = Promise.resolve({ value: next });
      if (!same(snapshot(storage), expected)) return { kind: "conflict" };
    } else if (typeof window !== "undefined") {
      throw new Error("Missing browser writer token");
    }
    while (steps.length) {
      const [key, raw] = steps[0];
      if (expected[key] !== raw) {
        uncertain = { ...expected, [key]: raw };
        if (raw === null) storage.removeItem(key);
        else storage.setItem(key, raw);
        if (!same(snapshot(storage), uncertain)) throw new Error("Write not verified");
        expected = uncertain;
        uncertain = null;
      }
      steps.shift();
    }
    const verified = readProgress(storage);
    if (!verified.state || changedSince({ slots: expected }, verified)) throw new Error("Read-back failed");
    return { ...verified, token };
  }

  async function commit(locks, getStorage = () => window.localStorage) {
    try {
      locks ??= navigator.locks;
      if (!locks?.request || !crypto.randomUUID) return { kind: "no-lock" };
      return await locks.request(current, { mode: "exclusive" }, async () => {
        // Some browsers report exceptions escaping the callback as page
        // errors even when the caller handles the rejected request.
        try {
          return await writeLocked(getStorage);
        } catch {
          return { kind: "failed" };
        }
      });
    } catch {
      return { kind: "failed" };
    }
  }
  return { state, commit };
}
