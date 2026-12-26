import { originalQuestionFor } from "./reading-activity-store.js";
import { STORY_DATA } from "./story-data.js";
import { getScene } from "./game-engine.js";
import { portraitDescription, portraitViewerModel, readingPortrait, isCovered } from "./portrait-viewer.js";
import { activityById } from "./reading-activity-data.js";
import { documentedHistory, replayRoute } from "./progress-validation.js";
import { STORY_FACT_KEYS } from "./game-state.js";
import { contentWarningForScene } from "./narrative-resolver.js";
import { evidenceForRecord, availableEvidence, contextKeyFor, readingIdFor } from "./reading-activity-engine.js";

export const JOURNAL_SECTIONS = [
  { id: "first-impressions", title: "My First Impressions" },
  { id: "between-the-lines", title: "Between the Lines" },
  { id: "words-as-evidence", title: "Words as Evidence" },
  { id: "changing-portrait", title: "The Changing Portrait" },
  { id: "choices-and-consequences", title: "Choices and Consequences" },
  { id: "changing-my-mind", title: "Changing My Mind" },
  { id: "personal-notes", title: "My Personal Notes" },
  { id: "final-reflection", title: "My Final Reflection" }
];

export const JOURNAL_LINKS = [
  { from: "B1", to: "B12", literaryTitle: "Dorian, from the first evening to the ending" },
  { from: "B2", to: "B3", literaryTitle: "Sibyl, on the stage and the morning after" },
  { from: "B4", to: "B10", literaryTitle: "Basil, before and after the locked room" },
  { from: "B5", to: "B7", literaryTitle: "The yellow book, then and later" },
  { from: "B6", to: "B9", literaryTitle: "The portrait, what can be seen and what society cannot see" }
];

export const LITERARY_TITLES = {
  B1: "Dorian, as I first saw him",
  B2: "Sibyl, on and off the stage",
  B3: "Sibyl, the morning after",
  B4: "Basil, asking for trust",
  B5: "The yellow book on the table",
  B6: "What the portrait shows",
  B7: "The book as a habit",
  B8: "What people know and only suspect",
  B9: "What society cannot see",
  B10: "Basil after the locked room",
  B11: "A small good act",
  B12: "Dorian after the ending I read"
};

export const BETWEEN_THE_LINES_IDS = ["B1", "B2", "B4", "B5", "B7", "B8", "B11"];

const SCENE_ORDER = [
  "c1-opening", "c1-basil-studio", "c1-henry-arrives", "c1-youth-question", "c1-portrait-unveiled", "c1-hidden-canvas", "c1-closing",
  "c2-theatre-lights", "c2-prince-charming", "c2-many-heroines", "c2-tell-basil-henry", "c2-offstage-sibyl", "c2-engagement", "c2-final-performance", "c2-backstage-choice", "c2-the-morning-after",
  "c3-morning-quiet", "c3-basil-arrives", "c3-basil-questions", "c3-behind-the-screen", "c3-the-expression", "c3-the-old-schoolroom", "c3-rules-of-secrecy", "c3-henrys-note", "c3-the-book-on-the-table",
  "c4-years-begin", "c4-the-book-as-habit", "c4-house-open", "c4-whispers", "c4-chosen-pleasure", "c4-locked-room-again", "c4-face-in-mirror", "c4-later-invitation", "c4-threshold",
  "c5-fog-at-the-door", "c5-what-people-say", "c5-answer-basil", "c5-show-you-the-truth", "c5-the-locked-room", "c5-basil-sees", "c5-basil-asks-for-change", "c5-after-the-truth", "c5-final-response", "c5-after-the-door",
  "c6-after-the-confrontation", "c6-the-world-has-noticed", "c6-a-new-life", "c6-the-good-act", "c6-the-test-of-motive", "c6-the-last-proof", "c6-what-it-shows", "c6-the-final-choice", "c6-what-remains"
];
const BRANCH_FACTS = ["sibylOutcome", "basilOutcome", "chapterSixOutcome", "yellowBookResponse"];
const STAGE_VALUE = { "stage-0": 0, "stage-1": 1, "stage-2": 2, "stage-3": 3, "stage-4": 4, "stage-5": 5, "stage-6": 6 };
const FIELD_POLICY = {
  reading: "identifier",
  readingMode: "required-match",
  sibylOutcome: "required-match",
  basilOutcome: "required-match",
  chapterSixOutcome: "required-match",
  yellowBookResponse: "required-match",
  actChoice: "required-match",
  motiveChoice: "required-match",
  basilSuspicion: "required-evolving",
  portraitStage: "required-evolving-stage"
};

export const ACTIVITY_CONTEXT_RULES = {
  B1: { relevant: [], irrelevant: ["reading"], evolving: [], required: [], missingAllowed: [], display: "Host scene must be documented. No branch fact is required." },
  B2: { relevant: [], irrelevant: ["reading"], evolving: [], required: [], missingAllowed: [], display: "Host scene must be documented. No branch fact is required." },
  B3: { relevant: ["sibylOutcome", "readingMode"], irrelevant: ["reading"], evolving: [], required: ["sibylOutcome", "readingMode"], missingAllowed: [], display: "Show only after the morning-after scene and a known Sibyl outcome. Unknown reading mode is not compatible." },
  B4: { relevant: ["sibylOutcome"], irrelevant: ["reading"], evolving: ["basilSuspicion"], required: ["sibylOutcome", "basilSuspicion"], missingAllowed: [], display: "Sibyl outcome must match. Basil suspicion is stored as required context and may later evolve; a missing suspicion is not compatible." },
  B5: { relevant: ["yellowBookResponse"], irrelevant: ["reading"], evolving: [], required: ["yellowBookResponse"], missingAllowed: [], display: "Yellow-book response must be known and match." },
  B6: { relevant: [], irrelevant: ["reading"], evolving: ["portraitStage"], required: ["portraitStage"], missingAllowed: [], display: "Portrait stage must be known. Later portrait progress does not hide the earlier B6 record." },
  B7: { relevant: ["yellowBookResponse"], irrelevant: ["reading"], evolving: [], required: ["yellowBookResponse"], missingAllowed: [], display: "Yellow-book response must be known and match the earlier B5 context." },
  B8: { relevant: [], irrelevant: ["reading"], evolving: ["basilSuspicion"], required: ["basilSuspicion"], missingAllowed: [], display: "Basil suspicion must be known. Later suspicion change does not by itself hide the completed B8 record." },
  B9: { relevant: ["sibylOutcome"], irrelevant: ["reading"], evolving: ["portraitStage"], required: ["portraitStage", "sibylOutcome"], missingAllowed: [], display: "Sibyl outcome must match. Portrait stage may advance from the B6 stage." },
  B10: { relevant: ["basilOutcome", "readingMode"], irrelevant: ["reading"], evolving: ["portraitStage"], required: ["basilOutcome", "portraitStage", "readingMode"], missingAllowed: [], display: "Basil outcome and reading mode must match. Portrait stage may advance after stage 5." },
  B11: { relevant: [], irrelevant: ["reading"], evolving: [], required: [], missingAllowed: [], display: "Host scene must be documented." },
  B12: { relevant: ["sibylOutcome", "basilOutcome", "chapterSixOutcome", "actChoice", "motiveChoice", "readingMode"], irrelevant: ["reading"], evolving: ["portraitStage"], required: ["sibylOutcome", "basilOutcome", "chapterSixOutcome", "portraitStage", "actChoice", "motiveChoice", "readingMode"], missingAllowed: [], display: "All ending facts must be known and match. Unknown required facts are not compatible." }
};

export function literaryTitle(activityId) {
  return LITERARY_TITLES[activityId] || activityId;
}

export function sceneIndex(sceneId) {
  return SCENE_ORDER.indexOf(sceneId);
}

// Structural reachability remains useful for diagnostics and navigation.
// Only documentedScene / documentedHistory may authorize reader content.
export function reconstructLivedRoute(state) {
  return replayRoute(state)?.map(step => step.sceneId) ?? null;
}

export function documentedScene(state, sceneId) {
  return documentedHistory(state).has(sceneId);
}

export function sceneReachStatus(state, sceneId) {
  if (!state || !sceneId || sceneIndex(sceneId) < 0) return { reached: false, kind: "unknown" };
  if (documentedScene(state, sceneId)) return { reached: true, kind: "documented" };
  const currentIndex = sceneIndex(state.sceneId);
  const targetIndex = sceneIndex(sceneId);
  const visits = Array.isArray(state.visitedScenes) ? state.visitedScenes : null;
  const visited = Boolean(visits && visits.includes(sceneId));
  const route = reconstructLivedRoute(state);
  const onRoute = Array.isArray(route) && route.includes(sceneId);
  if (currentIndex >= 0 && targetIndex > currentIndex) {
    return { reached: false, kind: visited || onRoute ? "later-than-current" : "future" };
  }
  if (visited) return { reached: false, kind: "unverified" };
  if (onRoute) return { reached: true, kind: "reconstructed" };
  if (visits && visits.length) return { reached: false, kind: "skipped-or-alternative" };
  if (route) return { reached: false, kind: "skipped-or-alternative" };
  return { reached: false, kind: "undocumented" };
}

export function sceneReached(state, sceneId) {
  return sceneReachStatus(state, sceneId).reached;
}

export function readingModeKnown(reading = {}) {
  return reading.modeKnown !== false && !reading.warningPending
    && (reading.skipSensitive === undefined || typeof reading.skipSensitive === "boolean");
}

export function currentStoryContext(state, reading = {}) {
  const facts = state?.storyFacts || {};
  return {
    sceneId: state?.sceneId || "",
    chapterId: state?.activeChapterId || "",
    sibylOutcome: facts.sibylOutcome ?? null,
    basilOutcome: facts.basilOutcome ?? null,
    chapterSixOutcome: facts.chapterSixOutcome ?? null,
    portraitStageUnlock: facts.portraitStageUnlock ?? null,
    yellowBookResponse: facts.yellowBookResponse ?? null,
    basilSuspicion: facts.basilSuspicion ?? null,
    skipSensitive: reading.skipSensitive === true,
    modeKnown: readingModeKnown(reading)
  };
}

function factFromContext(contextKey, field) {
  const match = new RegExp("(?:^|\\|)" + field + ":([^|]+)").exec(String(contextKey ?? ""));
  return match ? match[1] : null;
}

function readingModeFromKey(contextKey) {
  const key = String(contextKey ?? "");
  if (/(?:^|\|)shorter(?:\||$)/.test(key)) return "shorter";
  if (/(?:^|\|)full(?:\||$)/.test(key)) return "full";
  return null;
}

function latestChoice(state, sceneId) {
  const choices = Array.isArray(state?.choices) ? state.choices : [];
  for (let index = choices.length - 1; index >= 0; index -= 1) {
    if (choices[index]?.sceneId === sceneId) return choices[index].choiceId ?? null;
  }
  return null;
}

export function classifyFact(stored, current, relevant) {
  if (!relevant) return "irrelevant";
  if (stored == null || stored === "" || stored === "none") return "record-unknown";
  if (current == null || current === "" || current === "none") return "not-yet-revealed";
  return stored === current ? "compatible" : "incompatible";
}

function storedFact(record, field) {
  if (field === "actChoice") return record.branchState?.actChoice || factFromContext(record.contextKey, "act");
  if (field === "motiveChoice") return record.branchState?.motiveChoice || factFromContext(record.contextKey, "motive");
  if (field === "portraitStage") {
    const fromKey = /(?:^|\|)(stage-[0-6])(?:\||$)/.exec(String(record.contextKey ?? ""));
    return record.branchState?.portraitStage || factFromContext(record.contextKey, "portraitStage") || (fromKey ? fromKey[1] : null) || record.branchState?.portraitStageUnlock || null;
  }
  return record.branchState?.[field] ?? factFromContext(record.contextKey, field);
}

function currentFact(field, state, reading) {
  if (field === "readingMode") {
    if (!readingModeKnown(reading)) return null;
    return reading.skipSensitive === true ? "shorter" : "full";
  }
  if (field === "actChoice") return latestChoice(state, "c6-a-new-life");
  if (field === "motiveChoice") return latestChoice(state, "c6-the-test-of-motive");
  if (field === "portraitStage") {
    const unlock = state?.storyFacts?.portraitStageUnlock;
    return unlock || ("stage-" + String(portraitViewerModel(state).stage));
  }
  return state?.storyFacts?.[field] ?? null;
}

function stageNumber(value) {
  if (value == null || value === "" || value === "none") return null;
  if (STAGE_VALUE[value] != null) return STAGE_VALUE[value];
  const match = /^stage-([0-6])$/.exec(String(value));
  return match ? Number(match[1]) : null;
}

function classifyContextField(field, stored, current, reading) {
  const policy = FIELD_POLICY[field] || "required-match";
  if (policy === "identifier") return "identifier";
  if (field === "readingMode" && !readingModeKnown(reading)) return "unknown-mode";
  if (stored == null || stored === "" || stored === "none") return "record-unknown";
  if (policy === "required-evolving") {
    if (current == null || current === "" || current === "none") return "not-yet-revealed";
    return stored === current ? "compatible" : "evolved";
  }
  if (policy === "required-evolving-stage") {
    const storedStage = stageNumber(stored);
    const currentStage = stageNumber(current);
    if (storedStage == null) return "record-unknown";
    if (currentStage == null) return "not-yet-revealed";
    if (storedStage > currentStage) return "incompatible";
    return storedStage === currentStage ? "compatible" : "evolved";
  }
  return classifyFact(stored, current, true);
}

export function recordCompatibility(activity, record, state, reading = {}) {
  if (!activity || !record) return { ok: false, reason: "missing", facts: {} };
  if (record.readingId !== readingIdFor(state)) return { ok: false, reason: "other-reading", facts: {} };
  if (record.activityId && record.activityId !== activity.id) return { ok: false, reason: "wrong-activity", facts: {} };
  const reach = sceneReachStatus(state, activity.hostScene);
  if (reach.kind !== "documented") return { ok: false, reason: reach.kind === "future" || reach.kind === "later-than-current" ? "future-scene" : "undocumented-scene", facts: {} };
  const host = documentedHistory(state).get(activity.hostScene);
  if (!host) return { ok: false, reason: "undocumented-scene", facts: {} };
  if (reading.modeKnown === false && contentWarningForScene(getScene(host.sceneId), host)) {
    return { ok: false, reason: "unknown-mode", facts: {} };
  }
  // Check earlier values at the original host. A later stage or suspicion
  // can legitimately differ from the value on the day the note was written.
  for (const key of Object.keys(STORY_FACT_KEYS)) {
    if (Object.hasOwn(record.branchState || {}, key) && record.branchState[key] !== host.storyFacts[key]) {
      return { ok: false, reason: "incompatible", facts: {} };
    }
  }
  if (record.status === "skipped") return { ok: true, reason: "skipped", facts: {} };
  if (record.status !== "completed" || !record.originalAnswer) return { ok: false, reason: "incomplete", facts: {} };
  const facts = {};
  const fields = activity.contextFields || ["reading"];
  for (const field of fields) {
    const stored = field === "readingMode" ? readingModeFromKey(record.contextKey) : storedFact(record, field);
    const current = currentFact(field, host, reading);
    const fromKey = field === "readingMode" ? stored : storedFact({contextKey: record.contextKey}, field);
    if (fromKey != null && stored !== fromKey) return { ok: false, reason: "incompatible", facts };
    if (["portraitStage", "basilSuspicion"].includes(field) && stored && stored !== current) {
      // The restored final image has stage 0 while the last unlock stays 6.
      if (field !== "portraitStage" || stored !== "stage-" + readingPortrait(host).stage) {
        return { ok: false, reason: "incompatible", facts };
      }
    }
    const status = classifyContextField(field, stored, current, reading);
    facts[field] = status;
    if (status === "not-yet-revealed" || status === "incompatible" || status === "record-unknown" || status === "unknown-mode") {
      return { ok: false, reason: status, facts };
    }
  }
  if (fields.includes("sibylOutcome") || storedFact(record, "sibylOutcome")) {
    const storedSibyl = storedFact(record, "sibylOutcome");
    if (storedSibyl && storedSibyl !== "none") {
      const status = classifyFact(storedSibyl, state.storyFacts?.sibylOutcome ?? null, true);
      facts.sibylOutcome = facts.sibylOutcome || status;
      if (status === "not-yet-revealed" || status === "incompatible" || status === "record-unknown") {
        return { ok: false, reason: status, facts };
      }
    }
  }
  return { ok: true, reason: "compatible", facts };
}

export function recordsForReading(activityStore, state) {
  const readingId = readingIdFor(state);
  if (!readingId || !activityStore?.records) return [];
  return Object.entries(activityStore.records)
    .filter(([, record]) => record && record.readingId === readingId)
    .map(([recordId, record]) => ({ recordId, record }));
}

function visibleEvidence(activity, record, state, reading) {
  const host = documentedHistory(state).get(activity.hostScene);
  if (!host) return new Set();
  const mode = readingModeFromKey(record.contextKey);
  const warning = contentWarningForScene(getScene(host.sceneId), host);
  if (warning && (mode === null || !readingModeKnown(reading))) return new Set();
  return new Set(evidenceForRecord(activity, availableEvidence(activity, host, { skipSensitive: mode === "shorter" }), record).map(entry => entry.text));
}

export function visibleRecord(activityId, activityStore, state, reading = {}) {
  const activity = activityById(activityId);
  const matches = recordsForReading(activityStore, state).filter((item) => item.record.activityId === activityId && recordCompatibility(activity, item.record, state, reading).ok);
  if (!matches.length) return null;
  const currentKey = activity ? contextKeyFor(activity, state, reading) : null;
  const item = matches.find((item) => item.record.contextKey === currentKey) || matches[0];
  const allowed = visibleEvidence(activity, item.record, state, reading);
  const keep = field => (item.record[field] || []).filter(text => allowed.has(text));
  return { ...item, record: { ...item.record, originalEvidence: keep("originalEvidence"), laterEvidence: keep("laterEvidence") } };
}

export function hiddenCompletedRecords(activityId, activityStore, state, reading = {}) {
  const activity = activityById(activityId);
  return recordsForReading(activityStore, state).filter((item) => item.record.activityId === activityId && item.record.status === "completed" && !recordCompatibility(activity, item.record, state, reading).ok);
}

// Raw identities are also useful for legacy note lookup. Rendering always
// uses documentedEvidence so a stored string alone never becomes a quotation.
export function storedEvidence(activityStore, state, reading = {}) {
  const items = [];
  recordsForReading(activityStore, state).forEach(({ recordId, record }) => {
    const activity = activityById(record.activityId);
    if (!activity || !recordCompatibility(activity, record, state, reading).ok) return;
    if (record.status !== "completed") return;
    (record.originalEvidence || []).forEach((text) => {
      items.push({ evidenceId: recordId + "::originalEvidence::" + text, recordId, activityId: record.activityId, text, field: "originalEvidence" });
    });
    (record.laterEvidence || []).forEach((text) => {
      items.push({ evidenceId: recordId + "::laterEvidence::" + text, recordId, activityId: record.activityId, text, field: "laterEvidence" });
    });
  });
  return items;
}

export function documentedEvidence(activityStore, state, reading = {}) {
  const byRecord = new Map();
  return storedEvidence(activityStore, state, reading).filter(item => {
    if (!byRecord.has(item.recordId)) {
      const record = activityStore.records[item.recordId];
      const activity = activityById(record.activityId);
      byRecord.set(item.recordId, visibleEvidence(activity, record, state, reading));
    }
    return byRecord.get(item.recordId).has(item.text);
  });
}

function portraitForm(stage) {
  const src = STORY_DATA.assets?.portraitStages?.[stage];
  if (!src) return null;
  return { id: "stage-" + stage, stage, src, alt: portraitDescription(stage) };
}

function endingReady(state, reading) {
  return Boolean(state?.sceneId === "c6-what-remains" && state.chapterComplete && readingModeKnown(reading)
    && documentedScene(state, state.sceneId));
}

export function documentedPortraitForms(state, reading = {}) {
  const stages = new Set();
  const history = documentedHistory(state);
  for (const point of history.values()) {
    if (isCovered(point)) continue;
    if (point.sceneId === state.sceneId && !readingModeKnown(reading)) continue;
    const stage = readingPortrait(point).stage;
    // The journal only shows the last form after the ending, and the
    // canonical ending restores the young face instead.
    if (stage === 6 && point.sceneId !== "c6-what-remains") continue;
    stages.add(stage);
  }
  return [...stages].sort((a, b) => a - b).map(portraitForm).filter(Boolean);
}

export function portraitNoteAllowed(state, portraitId, reading = {}) {
  return documentedPortraitForms(state, reading).some((item) => item.id === portraitId);
}

export function noteVisibility(note, state, reading, activityStore) {
  if (!note || note.readingId !== readingIdFor(state)) return { show: false, reason: "other-reading" };
  if (note.status === "deleted") return { show: false, reason: "deleted" };
  const createdScene = note.storyContext?.sceneId;
  const history = documentedHistory(state);
  const origin = history.get(createdScene);
  if (!origin) return { show: false, reason: note.linkType === "quotation" ? "unavailable-context" : "later-context" };
  if (note.linkType === "scene" && !history.has(note.linkedObjectId)) {
    return { show: false, reason: "later-context" };
  }
  let ownTextOnly = false;
  if (note.linkType === "chapter") {
    const chapter = STORY_DATA.chapters.find((item) => item.id === note.linkedObjectId);
    const first = chapter?.firstScene || chapter?.scenes?.[0]?.id;
    if (!first || !history.has(first)) {
      // Legacy saves can prove the writing scene without proving the opening.
      ownTextOnly = chapter?.id === "chapter-1" && origin.activeChapterId === chapter.id &&
        note.storyContext.chapterId === chapter.id && note.status === "saved";
      if (!ownTextOnly) return { show: false, reason: "later-context" };
    }
  }
  const current = currentStoryContext(state, reading);
  const stored = note.storyContext || {};
  if (stored.modeKnown === false || !readingModeKnown(reading)) return { show: false, reason: "unknown-mode" };
  if (stored.chapterId && stored.chapterId !== origin.activeChapterId) return { show: false, reason: "other-branch" };
  for (const key of [...BRANCH_FACTS, "portraitStageUnlock", "basilSuspicion"]) {
    if ((stored[key] ?? null) !== origin.storyFacts[key]) return { show: false, reason: "other-branch" };
  }
  if (contentWarningForScene(getScene(createdScene), origin) && typeof stored.skipSensitive !== "boolean") {
    return { show: false, reason: "unknown-mode" };
  }
  if (typeof stored.skipSensitive === "boolean" && stored.skipSensitive === false && current.skipSensitive === true) {
    return { show: false, reason: "reading-mode" };
  }
  if (note.linkType === "quotation") {
    const source = quotationSourceStatus(note, state, reading, activityStore);
    if (source === "unavailable-context") return { show: false, reason: "unavailable-context" };
    if (source === "missing-source") return { show: true, reason: "missing-source" };
  }
  if (note.linkType === "portrait") {
    if (!/^stage-[0-6]$/.test(note.linkedObjectId || "")) return { show: true, reason: "missing-source" };
    if (note.linkedObjectId === "stage-6" && !endingReady(state, reading)) {
      return { show: false, reason: "future-portrait" };
    }
    if (!portraitNoteAllowed(state, note.linkedObjectId, reading)) {
      return { show: true, reason: "unavailable-portrait" };
    }
  }
  return { show: true, reason: ownTextOnly ? "own-text" : "visible" };
}

function quotationSourceStatus(note, state, reading, activityStore) {
  const linked = String(note.linkedObjectId || "");
  const evidence = documentedEvidence(activityStore, state, reading);
  if (evidence.some((item) => item.evidenceId === linked)) return "available";
  const records = activityStore?.records || {};
  const recordId = Object.keys(records).find((id) => linked === id || linked.startsWith(id + "::"));
  if (!recordId) return "missing-source";
  const record = records[recordId];
  const activity = activityById(record?.activityId);
  if (!activity || !recordCompatibility(activity, record, state, reading).ok) return "unavailable-context";
  const legacy = evidence.filter((item) => item.recordId === recordId && (recordId + "::" + item.text) === linked);
  if (legacy.length === 1) return "available";
  if (storedEvidence(activityStore, state, reading).some(item => item.evidenceId === linked)) return "unavailable-context";
  return "missing-source";
}

export function comparisonState(fromId, toId, activityStore, state, reading = {}) {
  const first = visibleRecord(fromId, activityStore, state, reading);
  const later = visibleRecord(toId, activityStore, state, reading);
  const firstHidden = hiddenCompletedRecords(fromId, activityStore, state, reading);
  const laterHidden = hiddenCompletedRecords(toId, activityStore, state, reading);
  if (!later && ["B3", "B10"].includes(toId) && readingModeKnown(reading) &&
      laterHidden.some(({record}) => recordCompatibility(activityById(toId), record, state,
        {...reading, skipSensitive: !reading.skipSensitive}).ok)) {
    return { kind: "hidden-mode", first, later: null };
  }
  if ((firstHidden.length || laterHidden.length) && (!first || !later)) {
    if (!first && firstHidden.length) return { kind: "incompatible", first, later, hidden: true };
  }
  if (later && !recordCompatibility(activityById(toId), later.record, state, reading).ok) {
    return { kind: "incompatible", first, later };
  }
  if (later?.record.laterAnswer && !later.record.viewChange) return { kind: "revised", first, later };
  if (first && later && later.record.status === "completed") {
    const structured = later.record.viewChange || first.record.viewChange;
    if (structured === "changed") return { kind: "changed", first, later };
    if (structured === "unchanged") return { kind: "unchanged", first, later };
    return { kind: "neutral", first, later };
  }
  if (first && first.record.status === "completed") return { kind: "only-first", first, later };
  if (later && later.record.status === "completed") return { kind: "only-later", first, later };
  if (!documentedScene(state, activityById(toId)?.hostScene) && first) return { kind: "only-first", first, later };
  return { kind: "empty", first, later };
}

export function storyConsequences(state, reading = {}) {
  const history = documentedHistory(state);
  if (!readingModeKnown(reading)) return [];
  const facts = state?.storyFacts || {};
  const shown = [];
  if (facts.sibylOutcome && history.has("c2-the-morning-after")) {
    if (facts.sibylOutcome === "dead-canonical") shown.push("Sibyl Vane is dead.");
    if (facts.sibylOutcome === "alive-estranged") shown.push("Sibyl is alive, but the promise has ended.");
    if (facts.sibylOutcome === "alive-together") shown.push("Sibyl is alive and keeps her own life.");
  }
  if (facts.basilOutcome && history.has("c5-after-the-door")) {
    if (facts.basilOutcome === "dead-canonical") shown.push("Basil is dead.");
    if (facts.basilOutcome === "alive-separated") shown.push("Basil survives and leaves.");
    if (facts.basilOutcome === "alive-helping") shown.push("Basil survives and leaves willing to offer limited human support.");
  }
  if (facts.yellowBookResponse && history.has("c3-henrys-note") && history.has("c3-the-book-on-the-table")) {
    if (facts.yellowBookResponse === "accepted") shown.push("The yellow book is now part of Dorian's private life.");
    if (facts.yellowBookResponse === "questioned") shown.push("The influence of the book has been questioned.");
    if (facts.yellowBookResponse === "escape") shown.push("Dorian used the yellow book as an escape.");
  }
  if (endingReady(state, reading)) {
    if (facts.chapterSixOutcome === "truth-faced") shown.push("You stop hiding the truth.");
    if (facts.chapterSixOutcome === "secret-kept") shown.push("You cover the portrait again and survive.");
    if (facts.chapterSixOutcome === "portrait-destroyed") shown.push("Dorian is dead. The portrait returns to its original young appearance.");
  }
  return shown;
}

export function finalReflectionAvailable(state, reading = {}) {
  return endingReady(state, reading);
}

export function choiceReflection(choice) {
  const scene = getScene(choice.sceneId);
  const current = scene?.choices?.find((item) => item.id === choice.choiceId);
  return current?.reflection ?? choice.reflection ?? "";
}

export function choiceLabel(choice) {
  const scene = getScene(choice.sceneId);
  const current = scene?.choices?.find((item) => item.id === choice.choiceId);
  return current?.label ?? choice.label ?? "A recorded choice";
}

export function activityPrompt(activity, record) {
  return originalQuestionFor(activity, record)?.text || "";
}

export function sceneTitle(sceneId) {
  return getScene(sceneId)?.title || "This reading";
}

export { activityById, readingIdFor };
