import { normaliseState, STORY_FACT_DEFAULTS } from "./game-state.js";
import { getScene, nextChapterAfter, storyMoves } from "./game-engine.js";
import { STORY_DATA } from "./story-data.js";

const record = x => x !== null && typeof x === "object" && !Array.isArray(x);
const sameMap = (left, right) => Object.keys(left).length === Object.keys(right).length
  && Object.keys(left).every(k => Object.hasOwn(right, k) && left[k] === right[k]);

// Replay at most one book. A valid scene ID by itself cannot prove that the
// reader has made the decisions and unlocked the facts needed to be there.
export function replayRoute(saved) {
  if (typeof saved?.sceneId !== "string" || !Array.isArray(saved.choices)) return null;
  let step = storyMoves.startNewGame();
  const route = [];
  for (let i = 0; i < Object.keys(STORY_DATA.scenes).length; i++) {
    const id = step.sceneId;
    route.push(step);
    if (id === saved.sceneId) return step.choices.length === saved.choices.length ? route : null;
    const scene = getScene(id);
    let result;
    if (scene.choices) {
      const choice = saved.choices[step.choices.length];
      if (choice?.sceneId !== id) return null;
      result = storyMoves.choose(step, id, choice.choiceId);
    } else if (step.chapterComplete) {
      const next = nextChapterAfter(step.activeChapterId);
      if (!next) return null;
      result = storyMoves.continueToChapter(step, next.id);
    } else {
      result = storyMoves.continueFromScene(step, id);
    }
    if (!result.ok) return null;
    step = result.state;
  }
  return null;
}

function followsStory(saved, documented) {
  const route = replayRoute(saved);
  if (!route) return false;
  const step = route.at(-1);
  if (!["activeChapterId", "chapterComplete", "reputation", "conscience", "portrait"]
      .every(k => step[k] === saved[k])
      || !["completedChapters", "flags", "storyFacts"].every(k => sameMap(step[k], saved[k]))) return false;

  // Older saves can omit any earlier scene. Keep only the explicit visits,
  // in order, and never inject replay's complete history into their states.
  let cursor = 0;
  for (const point of route) {
    if (saved.visitedScenes[cursor] !== point.sceneId) continue;
    cursor++;
    if (documented) documented.set(point.sceneId, {
      ...point, startedAt: saved.startedAt, visitedScenes: saved.visitedScenes.slice(0, cursor)
    });
  }
  if (route.length === 1 && documented) documented.set(step.sceneId, saved);
  return cursor === saved.visitedScenes.length
    && (route.length === 1 || saved.visitedScenes.at(-1) === step.sceneId);
}

export function inspectProgress(input) {
  return inspect(input);
}

// Evidence of availability, not of comprehension, watching or listening.
// No result from a failed validation may escape via a partially filled map.
export function documentedHistory(input) {
  const documented = new Map();
  return inspect(input, documented).state ? documented : new Map();
}

function inspect(input, documented) {
  if (!record(input)) return { kind: "corrupt" };
  if (!Object.hasOwn(input, "version")) return { kind: "incomplete" };
  if (![1, 2].includes(input.version)) return { kind: "unsupported" };
  const old = input.version === 1;
  const required = ["sceneId", "reputation", "conscience", "portrait", "flags", "choices",
    "visitedScenes", "chapterComplete", "startedAt", "updatedAt"];
  if (!old) required.push("activeChapterId", "completedChapters", "storyFacts");
  if (required.some(k => !Object.hasOwn(input, k))) return { kind: "incomplete" };

  if (typeof input.sceneId !== "string" || !Object.hasOwn(STORY_DATA.scenes, input.sceneId)
      || typeof input.chapterComplete !== "boolean"
      || !["startedAt", "updatedAt"].every(k => typeof input[k] === "string" && Number.isFinite(Date.parse(input[k])))
      || !record(input.flags) || !record(input.completedChapters ?? (old ? {} : null))
      || !record(input.storyFacts ?? (old ? {} : null))
      || !Array.isArray(input.visitedScenes) || !Array.isArray(input.choices)
      || !input.visitedScenes.every(id => typeof id === "string")
      || !input.choices.every(c => record(c) && typeof c.sceneId === "string"
        && typeof c.choiceId === "string" && typeof c.reflection === "string")
      || ("revision" in input && (typeof input.revision !== "string" || !input.revision))) {
    return { kind: "corrupt" };
  }
  // Reject lossy repairs by the historical, permissive normaliser. Chapter
  // facts added in later releases may be absent only when still unresolved.
  const state = normaliseState(input);
  const completed = { ...input.completedChapters };
  if (old && input.chapterComplete) completed[state.activeChapterId] = true;
  if ((!old && input.activeChapterId !== state.activeChapterId)
      || !sameMap(input.flags, state.flags)
      || !sameMap(completed, state.completedChapters)
      || !sameMap({ ...STORY_FACT_DEFAULTS, ...input.storyFacts }, state.storyFacts)
      || ["reputation", "conscience", "portrait"].some(k => state[k] !== input[k])
      || !followsStory(state, documented)) return { kind: "corrupt" };
  return { kind: old ? "legacy" : "valid", state };
}

export function decodeProgress(raw) {
  if (raw === null) return { kind: "empty" };
  try {
    return inspectProgress(JSON.parse(raw));
  } catch {
    return { kind: "corrupt" };
  }
}
