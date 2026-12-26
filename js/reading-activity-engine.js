import { getScene, portraitStage } from "./game-engine.js";
import { documentedHistory } from "./progress-validation.js";
import { STORY_FACT_KEYS } from "./game-state.js";
import { resolveSceneParagraphs, contentWarningForScene } from "./narrative-resolver.js";
import { portraitViewerModel, readingPortrait, isCovered } from "./portrait-viewer.js";
import { thoughtBySceneId } from "./inner-voice-catalog.js";
import { thoughtWouldBeAvailable, availableThought } from "./inner-voice.js";
import { READING_ACTIVITY_DATA, activityById } from "./reading-activity-data.js";

const STAGE_RANK = { "stage-3": 3, "stage-4": 4, "stage-5": 5, "stage-6": 6 };

function latestChoice(state, sceneId) {
  const choices = Array.isArray(state?.choices) ? state.choices : [];
  for (let index = choices.length - 1; index >= 0; index -= 1) {
    if (choices[index]?.sceneId === sceneId) return choices[index].choiceId ?? null;
  }
  return null;
}

export function readingIdFor(state) {
  return typeof state?.startedAt === "string" && state.startedAt ? state.startedAt : null;
}

export function evaluateActivityCondition(condition, state = {}, reading = {}) {
  if (condition === "always" || condition == null || condition === "") return { ok: true };
  if (condition === "storyFinished") return { ok: state.sceneId === 'c6-what-remains' && state.chapterComplete === true && STORY_FACT_KEYS.chapterSixOutcome.includes(state.storyFacts?.chapterSixOutcome) };
  if (condition === "s50") {
    const thought = thoughtBySceneId("c6-the-last-proof");
    return { ok: Boolean(thought && thought.scene === "S50" && thoughtWouldBeAvailable(thought, state, { skipSensitive: reading.skipSensitive === true })) };
  }
  const stageMatch = /^portraitStage>=([3-6])$/.exec(String(condition));
  if (stageMatch) {
    const unlocked = STAGE_RANK[state.storyFacts?.portraitStageUnlock] ?? 0;
    return { ok: unlocked >= Number(stageMatch[1]) || portraitStage(state) >= Number(stageMatch[1]) };
  }
  const factMatch = /^(sibylOutcome|basilOutcome|chapterSixOutcome)=([a-z-]+)$/.exec(String(condition));
  if (factMatch) return { ok: STORY_FACT_KEYS[factMatch[1]].includes(factMatch[2]) && state.storyFacts?.[factMatch[1]] === factMatch[2] };
  return { ok: false, unknown: true, condition: String(condition) };
}

export function conditionAllows(condition, state, reading) {
  return evaluateActivityCondition(condition, state, reading).ok === true;
}

// A passage from a previous scene needs both an explicit visit and the
// validated state at that visit. Later choices can change conditional prose.
function passageWasRead(entry, atVisit, reading, current) {
  const scene = getScene(entry.sceneId);
  if (!scene || !atVisit || !entry.text || !conditionAllows(entry.condition, atVisit, reading)) return false;
  const contains = skipSensitive => resolveSceneParagraphs(scene, atVisit, { skipSensitive })
    .some(paragraph => paragraph.includes(entry.text));
  // Save v2 has no history of earlier decisions to shorten a scene.
  if (!current && contentWarningForScene(scene, atVisit)) return contains(false) && contains(true);
  return contains(current && reading.skipSensitive === true);
}

export function availableEvidence(activity, state, reading = {}) {
  if (!activity || !state || reading.warningPending || reading.modeKnown === false) return [];
  const history = documentedHistory(state);
  return activity.evidence.filter((entry) => {
    const current = entry.sceneId === state.sceneId;
    // A current-scene text query can also be used to preview a passage. It
    // grants no prior visits. The book gates the panel on activityIsDocumented.
    const point = current ? state : history.get(entry.sceneId);
    return passageWasRead(entry, point, reading, current);
  });
}

// 5a1c522 evidence is historical. Never put it in the pool for a new answer.
const previousEdition = [
  {
    "old": "There is no grotesque horror in the room.",
    "next": "Even now, you recognise your own eyes in the painted face.",
    "scene": "c3-rules-of-secrecy",
    "activity": "B6"
  },
  {
    "old": "You remain alive, but the story offers no promise of forgiveness, legal pardon, restored relationships, or a better portrait.",
    "next": "You are still alive. Whether others will forgive you, what the law will decide, and whether your friends will return remain uncertain. Even the portrait offers no promise of change.",
    "scene": "c6-what-remains",
    "activity": "B12"
  },
  {
    "old": "Dorian is dead.",
    "next": "Your life has ended.",
    "scene": "c6-what-remains",
    "activity": "B12"
  }
];
export function editionLabel(text) {
  return previousEdition.some(item => item.old === text) ? "Earlier edition (A9.1, 5a1c522)" : "";
}

export function evidenceForRecord(activity, eligible, record, draft) {
  const saved = new Set([...(record?.originalEvidence || []), ...(record?.laterEvidence || []), ...(draft?.evidence || [])]);
  const entries = eligible.slice();
  for (const item of previousEdition) {
    if (item.activity !== activity.id || !saved.has(item.old)) continue;
    const match = eligible.find(e => e.sceneId === item.scene && e.text === item.next);
    if (match) entries.push({...match, text:item.old, historical:true});
  }
  return entries;
}

export function contextKeyFor(activity, state, reading = {}) {
  const facts = state?.storyFacts ?? {};
  const parts = (activity.contextFields ?? ["reading"]).map((field) => {
    if (field === "reading") return "reading";
    if (field === "readingMode") return reading.skipSensitive ? "shorter" : "full";
    if (field === "portraitStage") return "stage-" + String(portraitViewerModel(state).stage);
    if (field === "actChoice") return "act:" + String(latestChoice(state, "c6-a-new-life") ?? "none");
    if (field === "motiveChoice") return "motive:" + String(latestChoice(state, "c6-the-test-of-motive") ?? "none");
    return field + ":" + String(facts[field] ?? "none");
  });
  return parts.join("|");
}

export function recordIdFor(activity, state, reading = {}) {
  const readingId = readingIdFor(state);
  if (!activity || !readingId) return null;
  return readingId + "::" + activity.id + "::" + contextKeyFor(activity, state, reading);
}

export function activitiesForScene(sceneId) {
  return READING_ACTIVITY_DATA.activities.filter((item) => item.hostScene === sceneId);
}

export function activityIsAvailable(activity, state, reading = {}) {
  if (!activity || !state || reading.warningPending) return false;
  if (state.sceneId !== activity.hostScene) return false;
  if (activity.requiresFact && !STORY_FACT_KEYS[activity.requiresFact]?.includes(state.storyFacts?.[activity.requiresFact])) return false;
  if (activity.requiresChoiceScene && !latestChoice(state, activity.requiresChoiceScene)) return false;
  if (activity.requiresFinished && !conditionAllows("storyFinished", state, reading)) return false;
  if (activity.portraitStage) {
    const unlocked = STAGE_RANK[state.storyFacts?.portraitStageUnlock] ?? 0;
    if (unlocked < activity.portraitStage) return false;
  }
  // This is the location of the activity in the book. A usable activity
  // additionally needs a validated reading and a source for its evidence.
  return true;
}

export function activityIsDocumented(activity, state, reading = {}) {
  if (!activityIsAvailable(activity, state, reading) || reading.modeKnown === false) return false;
  if (!documentedHistory(state).has(activity.hostScene)) return false;
  return availableEvidence(activity, state, reading).length > 0
    || (activity.evidenceRule?.B1?.required === false && Boolean(availableImage(activity, state)));
}

function voiceSceneId(voiceId) {
  const map = { S10: "c2-many-heroines", S19: "c3-basil-questions", S23: "c3-rules-of-secrecy", S27: "c4-the-book-as-habit", S32: "c4-face-in-mirror", S50: "c6-the-last-proof" };
  return map[voiceId] ?? null;
}

// Theoretical eligibility at an arbitrary point. A reader-facing transcript
// uses documentedVoice below to check the actual scene and its anchor.
export function availableVoice(activity, state, reading = {}) {
  if (!activity?.voiceId) return null;
  const thought = thoughtBySceneId(voiceSceneId(activity.voiceId));
  if (!thought || thought.scene !== activity.voiceId) return null;
  if (!thoughtWouldBeAvailable(thought, state, { skipSensitive: reading.skipSensitive === true })) return null;
  return { id: thought.scene, text: thought.en };
}

export function documentedVoice(activity, state, reading = {}) {
  if (!activity?.voiceId || reading.warningPending || reading.modeKnown === false) return null;
  const history = documentedHistory(state);
  if (!history.has(activity.hostScene)) return null;
  const sceneId = voiceSceneId(activity.voiceId);
  const point = history.get(sceneId);
  if (!point) return null;
  const placement = availableThought(sceneId, point, undefined, { skipSensitive: reading.skipSensitive === true });
  const thought = placement?.thought;
  return thought && thought.scene === activity.voiceId ? { id: thought.scene, text: thought.en } : null;
}

export function availableImage(activity, state) {
  if (!activity || state?.sceneId !== activity.hostScene) return null;
  const point = documentedHistory(state).get(activity.hostScene);
  if (!point) return null;
  if (activity.image) return { src: activity.image, alt: activity.imageAlt };
  if (isCovered(point)) return null;
  const model = readingPortrait(point);
  if (!(activity.imageStage === model.stage || (activity.imageEnding && conditionAllows("storyFinished", point)))) return null;
  return model.asset ? { src: model.asset, alt: model.stageText } : null;
}

export function promptFor(activity, support, hasPrior) {
  const useSkip = Boolean(activity.requiresPrior) && !hasPrior;
  if (support === "A2") return useSkip ? activity.promptWithoutPriorA2 : activity.promptA2;
  if (support === "B2") return useSkip ? activity.promptWithoutPriorB2 : activity.promptB2;
  return useSkip ? activity.promptWithoutPriorB1 : activity.promptB1;
}

// B7 and B9 compare passages, so the standard wording also works without
// a previous answer. This does not change the separate classroom alternatives.
export function readingPrompt(activity, support, hasPrior) {
  return promptFor(activity, support, hasPrior) || promptFor(activity, support, true);
}

export function stepsFor(activity, support, hasPrior) {
  if (support !== "A2") return [];
  if (activity.requiresPrior && !hasPrior && activity.stepsWithoutPrior) return activity.stepsWithoutPrior;
  return activity.steps ?? [];
}

export function evidenceRuleFor(activity, support) {
  return activity.evidenceRule?.[support] ?? activity.evidenceRule?.B1 ?? { min: 1, max: null, required: true, compare: false };
}

// Compare with the original host, not with a later stage or suspicion.
// An omitted branch field is tolerable only where the activity's exact
// context key already supplies the required context or it is irrelevant.
export function recordForCurrentReading(activity, state, reading, record) {
  if (!record || record.readingId !== readingIdFor(state) || record.activityId !== activity?.id
      || state?.sceneId !== activity?.hostScene || !activityIsDocumented(activity, state, reading)
      || record.contextKey !== contextKeyFor(activity, state, reading)) return false;
  const branch = record.branchState ?? {};
  for (const key of Object.keys(STORY_FACT_KEYS)) {
    if (Object.hasOwn(branch, key) && branch[key] !== state.storyFacts[key]) return false;
  }
  if (Object.hasOwn(branch, "portraitStage") && branch.portraitStage !== "stage-" + readingPortrait(state).stage) return false;
  for (const [field, scene] of [["actChoice", "c6-a-new-life"], ["motiveChoice", "c6-the-test-of-motive"]]) {
    if (Object.hasOwn(branch, field) && branch[field] !== latestChoice(state, scene)) return false;
  }
  if (record.status === "skipped") return true;
  if (record.status !== "completed" || !record.originalAnswer?.trim()) return false;
  const allowed = new Set(evidenceForRecord(activity, availableEvidence(activity, state, reading), record).map(entry => entry.text));
  return [record.originalEvidence, record.laterEvidence].every(items =>
    Array.isArray(items) && items.every(text => allowed.has(text)) && items.length === new Set(items).size);
}

export function documentedPriorRecord(activity, state, reading, store) {
  const prior = activityById(activity?.requiresPrior);
  if (!prior || !store || reading?.warningPending || reading?.modeKnown === false) return null;
  const history = documentedHistory(state);
  const host = history.get(prior.hostScene);
  if (!host || !history.has(activity.hostScene)) return null;
  // None of the five earlier activities needs a sensitive scene. Do not
  // borrow the current setting for any future link whose source does.
  if (contentWarningForScene(getScene(host.sceneId), host)) return null;
  const mode = { skipSensitive: false };
  const id = recordIdFor(prior, host, mode);
  const row = store.records?.[id];
  return row?.status === "completed" && recordForCurrentReading(prior, host, mode, row) ? row : null;
}

export function otherContextRecords(activity, state, reading, store) {
  const currentId = recordIdFor(activity, state, reading);
  const readingId = readingIdFor(state);
  if (!activity || !currentId || !readingId || !store) return [];
  const prefix = readingId + "::" + activity.id + "::";
  return Object.entries(store.records ?? {})
    .filter(([id, record]) => id.startsWith(prefix) && id !== currentId && record && record.readingId === readingId)
    .map(([id, record]) => ({ id, record }));
}

function factFromContext(contextKey, field) {
  const match = new RegExp("(?:^|\\|)" + field + ":([^|]+)").exec(String(contextKey ?? ""));
  return match ? match[1] : null;
}

function priorRecordCompatible(prior, record, state, reading) {
  if (!record || record.status !== "completed" || !record.originalAnswer) return false;
  if (record.readingId !== readingIdFor(state)) return false;
  if (record.activityId && record.activityId !== prior.id) return false;
  const facts = state?.storyFacts ?? {};
  const fields = prior.contextFields ?? ["reading"];
  for (const field of fields) {
    if (field === "reading" || field === "portraitStage" || field === "basilSuspicion") continue;
    if (field === "readingMode") {
      const storedMode = String(record.contextKey ?? "").includes("shorter")
        ? "shorter"
        : String(record.contextKey ?? "").includes("|full") || String(record.contextKey ?? "").endsWith("full")
          ? "full"
          : null;
      if (storedMode && storedMode !== (reading?.skipSensitive ? "shorter" : "full")) return false;
      continue;
    }
    const stored = record.branchState?.[field] ?? factFromContext(record.contextKey, field);
    if (stored && stored !== "none" && facts[field] && stored !== facts[field]) return false;
  }
  if (fields.includes("sibylOutcome")) {
    const storedSibyl = record.branchState?.sibylOutcome ?? factFromContext(record.contextKey, "sibylOutcome");
    if (storedSibyl && storedSibyl !== "none" && facts.sibylOutcome && storedSibyl !== facts.sibylOutcome) return false;
  }
  return true;
}

// Low-level lookup by reading and context for legacy clients. It cannot
// establish passage availability and is not used to render a reader's answer.
export function priorRecord(activity, state, reading, store) {
  if (!activity?.requiresPrior) return null;
  const prior = activityById(activity.requiresPrior);
  if (!prior) return null;
  const readingId = readingIdFor(state);
  if (!readingId || !store) return null;
  const prefix = readingId + "::" + prior.id + "::";
  const compatible = Object.entries(store.records ?? {})
    .filter(([key, item]) => key.startsWith(prefix) && priorRecordCompatible(prior, item, state, reading))
    .sort((left, right) => String(left[1].updatedAt ?? "").localeCompare(String(right[1].updatedAt ?? "")));
  return compatible[0]?.[1] ?? null;
}

export { activityById, READING_ACTIVITY_DATA };
