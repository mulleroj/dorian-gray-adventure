import { getScene } from "../game-engine.js";
import { decodeProgress, documentedHistory, inspectProgress } from "../progress-validation.js";
import { STORAGE_KEY } from "../game-state.js";
import { contentWarningForScene } from "../narrative-resolver.js";
import { evidenceForRecord, editionLabel, activitiesForScene, availableEvidence, contextKeyFor, evidenceRuleFor, recordIdFor } from "../reading-activity-engine.js";
import { createActivityStore, originalQuestionFor } from "../reading-activity-store.js";
import { literaryTitle, recordCompatibility } from "../readers-journal-engine.js";

const branchKeys = ["sibylOutcome", "basilOutcome", "chapterSixOutcome", "portraitStageUnlock"];
const recordKeys = new Set(["readingId", "activityId", "contextKey", "status", "supportLevel", "originalAnswer", "originalQuestion",
  "originalEvidence", "laterAnswer", "laterEvidence", "changeReason", "branchState", "updatedAt", "revision", "skippedAfterCompletion"]);

function compatible(activity, record, host, mode, visits) {
  if (record?.status !== "completed" || Object.keys(record).some(k => !recordKeys.has(k))
      || record.contextKey !== contextKeyFor(activity, host, mode)
      || !recordCompatibility(activity, record, host, mode).ok
      || !Number.isInteger(record.revision) || record.revision < 1
      || typeof record.updatedAt !== "string" || !Number.isFinite(Date.parse(record.updatedAt))
      || ("skippedAfterCompletion" in record && typeof record.skippedAfterCompletion !== "boolean")) return false;
  const branch = record.branchState;
  if (!branch || Object.keys(branch).length !== branchKeys.length
      || !branchKeys.every(k => Object.hasOwn(branch, k) && branch[k] === host.storyFacts[k])) return false;
  if (record.laterAnswer === null ? record.laterEvidence.length || record.changeReason
      : !record.laterAnswer.trim() || record.revision < 2) return false;
  // A legacy revision can lack the first level. Check the lowest possible
  // minimum only when no trustworthy level survived.
  const minimum = level => level ? evidenceRuleFor(activity, level).min :
    Math.min(...Object.values(activity.evidenceRule).map(rule => rule.min));
  const firstLevel = originalQuestionFor(activity, record)?.level ?? (record.laterAnswer ? null : record.supportLevel);
  if (record.originalEvidence.length < minimum(firstLevel)
      || (record.laterAnswer && record.laterEvidence.length < minimum(record.supportLevel))) return false;
  const allowed = new Set(evidenceForRecord(activity, availableEvidence(activity, host, mode)
    .filter(entry => visits.includes(entry.sceneId)), record).map(entry => entry.text));
  return [record.originalEvidence, record.laterEvidence].every(list =>
    new Set(list).size === list.length && list.every(text => allowed.has(text)));
}

function reflection(activity, record) {
  const title = literaryTitle(activity.id);
  const fields = [];
  function add(id, label, value) {
    if (value?.trim()) fields.push({ id, label: /evidence/i.test(id) && editionLabel(value) ? label + " · " + editionLabel(value) : label, value });
  }
  add("title", "Reflection", title);
  const question = originalQuestionFor(activity, record);
  if (question) add("prompt", "Original question (" + question.level + ")", question.text);
  add("answer", "Original answer", record.originalAnswer);
  record.originalEvidence.forEach((value, i) => add("evidence-" + i, "Original evidence", value));
  add("later", "Later answer", record.laterAnswer);
  record.laterEvidence.forEach((value, i) => add("laterEvidence-" + i, "Later evidence", value));
  add("reason", "Why my view changed", record.changeReason);
  return { id: activity.id, title, fields };
}

function* matchingRows(state, reading, store) {
  for (const host of documentedHistory(state).values()) {
    for (const activity of activitiesForScene(host.sceneId)) {
      const warning = contentWarningForScene(getScene(host.sceneId), host);
      // Earlier decisions to shorten a sensitive scene are not in the save.
      if (warning && host.sceneId !== state.sceneId) continue;
      const mode = { skipSensitive: host.sceneId === state.sceneId && reading.skipSensitive };
      if (mode.skipSensitive && !warning?.canSkip) continue;
      const record = store.records[recordIdFor(activity, host, mode)];
      if (compatible(activity, record, host, mode, state.visitedScenes)) yield reflection(activity, record);
    }
  }
}

function knownReading(reading) {
  return reading?.warningPending === false && typeof reading.skipSensitive === "boolean" && reading.modeKnown !== false;
}

// The scene renders before its asynchronous save finishes. Only the button
// uses in-memory availability. Opening it still requires a matching save.
export function canOfferSharing(state, reading, store) {
  try {
    return knownReading(reading) && inspectProgress(state).kind === "valid" &&
      !matchingRows(state, reading, store).next().done;
  } catch {
    return false;
  }
}

// Read the two production sources afresh. No backup, draft, QA or journal
// record is a substitute for a saved response from the current reading.
export function readReflections(state, reading, storage) {
  if (!knownReading(reading)) return null;
  try {
    const source = storage ?? window.localStorage;
    const progress = source.getItem(STORAGE_KEY);
    const saved = decodeProgress(progress);
    if (saved.kind !== "valid" || inspectProgress(state).kind !== "valid"
        || ["startedAt", "sceneId", "choices", "visitedScenes"].some(key =>
          JSON.stringify(state[key]) !== JSON.stringify(saved.state[key]))) return null;
    const data = createActivityStore({ storage: source }).read();
    if (data.kind !== "ok") return null;
    const rows = [...matchingRows(saved.state, reading, data.store)];
    return { progress, revision: data.store.revision, rows };
  } catch {
    return null;
  }
}

export function selectedText(row, ids) {
  return row.fields.filter(field => ids.has(field.id))
    .map(field => field.label + "\n" + field.value).join("\n\n");
}
