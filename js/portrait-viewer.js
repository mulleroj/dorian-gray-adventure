import { STORY_DATA } from "./story-data.js";
import { portraitStage } from "./game-engine.js";

const STAGE_TEXT = [
  "Untouched surface",
  "A troubling detail",
  "The painted warning",
  "A deeper visible change",
  "The established damage",
  "The witnessed damage",
  "The final evidence"
];

export function portraitStageText(stage) {
  return STAGE_TEXT[stage] ?? STAGE_TEXT[0];
}

export function portraitAssetForStage(stage) {
  const asset = STORY_DATA.assets?.portraitStages?.[stage];
  return typeof asset === "string" && asset.trim() ? asset : null;
}

function portraitDisplayStage(state = {}) {
  const restoredAtEnding = state.activeChapterId === "chapter-6"
    && state.sceneId === "c6-what-remains"
    && state.storyFacts?.chapterSixOutcome === "portrait-destroyed";
  if (restoredAtEnding) return 0;
  return Number.isInteger(state.stage) ? state.stage : portraitStage(state);
}

export function portraitViewerModel(state = {}) {
  const stage = portraitDisplayStage(state);
  return {
    stage,
    stageText: portraitStageText(stage),
    asset: portraitAssetForStage(stage)
  };
}

const covered = new Set(["c1-opening", "c1-basil-studio", "c1-henry-arrives", "c1-youth-question"]);

export function isCovered(state) {
  return !state || covered.has(state.sceneId);
}

// The reader sees only the last disclosed image, even on the title screen.
export function readingPortrait(state, warningPending = false) {
  if (isCovered(state) || state.sceneId === "c1-portrait-unveiled") return portraitViewerModel({ stage: 0 });
  if (warningPending && state.sceneId === "c6-what-remains") {
    return portraitViewerModel({ stage: portraitStage(state) });
  }
  return portraitViewerModel(state);
}

const details = [
  "Dorian stands beside a chair. His face is young and his mouth is relaxed.",
  "A faint line appears near the corner of Dorian’s mouth.",
  "The line at Dorian’s mouth is clearer. His eyes look less gentle.",
  "Dorian’s eyes look tired. His lips form a harder line.",
  "There are deeper shadows under Dorian’s eyes. His lips are tight.",
  "Dorian’s cheeks look thinner. His eyes are dark and his mouth turns down.",
  "Deep lines cross Dorian’s forehead and cheeks. His eyes look sunken."
];

export function portraitDescription(stage) {
  return details[stage];
}
