import { STORY_FACT_KEYS } from "./game-state.js";
import { chapterFourBehaviourProfile } from "./chapter-four-behaviour.js";

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function choiceWasMade(state, choice) {
  return isPlainObject(choice)
    && typeof choice.sceneId === "string"
    && typeof choice.choiceId === "string"
    && state.choices?.some((item) => item.sceneId === choice.sceneId && item.choiceId === choice.choiceId);
}

function storyFactMatches(state, requirement) {
  if (!isPlainObject(requirement) || typeof requirement.key !== "string") return null;
  if (!Object.hasOwn(STORY_FACT_KEYS, requirement.key)) return null;
  const values = STORY_FACT_KEYS[requirement.key];
  const actual = state.storyFacts?.[requirement.key];
  if (!values.includes(actual) || (requirement.value !== null && !values.includes(requirement.value))) return null;
  return actual === requirement.value;
}

// Unknown is distinct from false. In particular, "not dead" cannot
// establish that a character is alive before the outcome is known.
function evaluate(state, condition) {
  if (!isPlainObject(condition)) return null;

  const checks = [];
  if (typeof condition.flag === "string") {
    checks.push(state.flags?.[condition.flag] === (condition.value ?? true));
  }
  if (condition.choice) checks.push(choiceWasMade(state, condition.choice));
  if (condition.storyFact) checks.push(storyFactMatches(state, condition.storyFact));
  for (const [test, score] of [["minReputation", "reputation"], ["minConscience", "conscience"], ["minPortrait", "portrait"]]) {
    if (condition[test] !== undefined) checks.push(Number.isFinite(state[score]) ? state[score] >= condition[test] : null);
  }
  if (typeof condition.behaviourProfile === "string") {
    checks.push(chapterFourBehaviourProfile(state) === condition.behaviourProfile);
  }
  if (Array.isArray(condition.all)) checks.push(...condition.all.map(item => evaluate(state, item)));
  if (Array.isArray(condition.any)) {
    const results = condition.any.map(item => evaluate(state, item));
    checks.push(results.includes(true) ? true : results.includes(null) ? null : false);
  }
  if (condition.not) {
    const result = evaluate(state, condition.not);
    checks.push(result === null ? null : !result);
  }
  if (!checks.length || checks.includes(null)) return null;
  return checks.every(Boolean);
}

export function matchesNarrativeCondition(state = {}, condition = {}) {
  return evaluate(state, condition) === true;
}

function renderSegment(segment, state, skipSensitive) {
  if (typeof segment === "string") return segment;
  if (!isPlainObject(segment) || typeof segment.text !== "string") return null;
  if (segment.when && !matchesNarrativeCondition(state, segment.when)) return null;
  if (skipSensitive && segment.sensitive) return segment.shortText ?? null;
  const reading = segment.readings?.find(item => matchesNarrativeCondition(state, item.when));
  return reading?.text ?? segment.text;
}

export function resolveSceneParagraphs(scene, state = {}, options = {}) {
  if (!scene) return [];
  const conditional = (scene.conditionalText ?? []).filter(segment => segment.when);
  return [...(scene.paragraphs ?? []), ...conditional]
    .map(segment => renderSegment(segment, state, options.skipSensitive === true))
    .filter(text => typeof text === "string");
}

export function resolveStoryNote(scene, state = {}) {
  if (!scene) return "";
  const variants = scene.storyNoteByStoryFact;
  if (variants && typeof variants === "object") {
    for (const [key, values] of Object.entries(variants)) {
      const value = state.storyFacts?.[key];
      if (value && typeof values?.[value] === "string") return values[value];
    }
  }
  return typeof scene.sourceNote === "string" ? scene.sourceNote : "";
}

export function contentWarningForScene(scene, state = {}) {
  if (!isPlainObject(scene?.contentWarning)) return null;
  const warning = scene.contentWarning;
  if (typeof warning.title !== "string" || typeof warning.message !== "string") return null;
  if (warning.when && !matchesNarrativeCondition(state, warning.when)) return null;
  return {
    title: warning.title,
    message: warning.message,
    canSkip: warning.canSkip !== false
  };
}

export function contentWarningAction(scene, action, state = {}) {
  const warning = contentWarningForScene(scene, state);
  const allowedActions = ["continue", "skip", "pause"];
  if (!warning || !allowedActions.includes(action)) return { ok: false, reason: "warning-action-not-available" };
  if (action === "skip" && !warning.canSkip) return { ok: false, reason: "warning-skip-not-available" };
  return { ok: true, action };
}
