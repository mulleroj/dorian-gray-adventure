// Classroom metadata is derived on import. The only transitions below are the
// book's pure storyMoves. They neither read nor write an individual save.
import { STORY_DATA } from "../story-data.js";
import { READING_ACTIVITY_DATA } from "../reading-activity-data.js";
import { INNER_VOICE_THOUGHTS, SILENT_SCENE_IDS } from "../inner-voice-catalog.js";
import { getScene, nextChapterAfter, storyMoves } from "../game-engine.js";
import { readingPortrait, portraitStageText, portraitDescription, isCovered } from "../portrait-viewer.js";
import { CHAPTER_FOUR_CHOICE_CLASSIFICATION } from "../chapter-four-behaviour.js";
import { ACTIVITY_CONTEXT_RULES, LITERARY_TITLES } from "../readers-journal-engine.js";

const FATES = ["sibylOutcome", "basilOutcome", "chapterSixOutcome"];

function convert(when) {
  if (when == null) return null;
  if (typeof when !== "object" || Array.isArray(when)) return { type: "unsupported" };
  const supported = ["flag", "value", "choice", "storyFact", "minPortrait", "behaviourProfile", "all", "any", "not"];
  if (Object.keys(when).some((key) => !supported.includes(key))) return { type: "unsupported" };
  const parts = [];
  if (typeof when.flag === "string") parts.push({ type: "flag", name: when.flag, value: when.value ?? true });
  if (when.choice) parts.push({ type: "choice", sceneId: when.choice.sceneId, id: when.choice.choiceId });
  if (when.storyFact) parts.push({ type: "fact", key: when.storyFact.key, value: when.storyFact.value });
  if (when.minPortrait !== undefined) parts.push({ type: "minPortrait", value: when.minPortrait });
  if (typeof when.behaviourProfile === "string") parts.push({ type: "profile", value: when.behaviourProfile });
  if (Array.isArray(when.all)) parts.push({ type: "all", checks: when.all.map(convert) });
  if (Array.isArray(when.any)) parts.push({ type: "any", checks: when.any.map(convert) });
  if (when.not) parts.push({ type: "not", check: convert(when.not) });
  if (parts.length === 0) return { type: "unsupported" };
  return parts.length === 1 ? parts[0] : { type: "all", checks: parts };
}

function segment(item) {
  if (typeof item === "string") return { text: item };
  const result = { text: item.text };
  if (item.when) result.when = convert(item.when);
  if (item.sensitive) result.sensitive = true;
  if (typeof item.shortText === "string") result.shortText = item.shortText;
  if (Array.isArray(item.readings)) result.readings = item.readings.map((reading) => ({ when: convert(reading.when), text: reading.text }));
  return result;
}

const sceneOrder = Object.keys(STORY_DATA.scenes);
const sceneIndex = Object.fromEntries(sceneOrder.map((id, index) => [id, index]));
const scenes = {};
const flags = {};
const choiceEffects = {};
const sceneEffects = {};
const visualScenes = {};

for (const [id, scene] of Object.entries(STORY_DATA.scenes)) {
  const conditional = (scene.conditionalText ?? []).filter((item) => item.when);
  scenes[id] = {
    id,
    index: sceneIndex[id],
    chapterId: scene.chapterId,
    kind: scene.kind || "narrative",
    title: scene.title,
    location: scene.location || "",
    paragraphs: (scene.paragraphs || []).filter((item) => typeof item === "string"),
    segments: [...(scene.paragraphs || []), ...conditional].map(segment),
    terms: scene.terms || [],
    sourceNote: scene.sourceNote || "",
    decisionLabel: scene.decisionLabel || "",
    visual: scene.visual || null,
    contentWarning: scene.contentWarning
      ? { when: scene.contentWarning.when ? convert(scene.contentWarning.when) : { type: "always" }, title: scene.contentWarning.title, message: scene.contentWarning.message }
      : null,
    choices: (scene.choices || []).map((choice) => ({
      id: choice.id,
      label: choice.label,
      description: choice.description || "",
      reflection: choice.reflection || ""
    }))
  };
  if (scene.effects?.portrait !== undefined) throw new Error("scene portrait effect is not modelled: " + id);
  if (scene.effects?.storyFacts) sceneEffects[id] = { facts: scene.effects.storyFacts };
  for (const key of ["location", "character"]) {
    if (scene.visual?.[key]) (visualScenes[scene.visual[key]] = visualScenes[scene.visual[key]] || []).push(id);
  }
  for (const choice of scene.choices || []) {
    if (choice.requires) throw new Error("choice requirement is not modelled: " + id + "/" + choice.id);
    const effects = choice.effects || {};
    (choiceEffects[id] = choiceEffects[id] || {})[choice.id] = {
      portrait: effects.portrait ?? 0,
      facts: effects.storyFacts || {}
    };
    for (const [flag, value] of Object.entries(effects.flags || {})) {
      if (value !== true) throw new Error("flag value is not modelled: " + flag);
      (flags[flag] = flags[flag] || []).push({ sceneId: id, choiceId: choice.id });
    }
  }
}

// Decisions are local to the chapter in each production outcome resolver.
// Expand each chapter exactly once per incoming portrait value. At a chapter
// boundary discard histories equivalent for subsequent portrait transitions.
// This avoids both random sampling and a cross product of full readings.
const fateChapters = { "chapter-2": "sibylOutcome", "chapter-5": "basilOutcome", "chapter-6": "chapterSixOutcome" };
const fateTables = {};
const stagesAtScene = {};
// Keep the co-occurring early stages as well as each scene's possible stages.
// A route ends at the chapter boundary or at the last scene before stage 3.
// The next chapter joins on the internal score, not the displayed stage.
const earlyPortraitRoutes = [];
const skipped = new Set();
let starts = [storyMoves.startNewGame()];
for (const chapter of STORY_DATA.chapters) {
  const fate = fateChapters[chapter.id];
  const decisions = sceneOrder.filter((id) => scenes[id].chapterId === chapter.id && scenes[id].choices.length);
  if (fate) fateTables[fate] = { scenes: decisions, table: {} };
  const routes = ["chapter-1", "chapter-2", "chapter-3"].includes(chapter.id) ? new Map() : null;
  if (routes) earlyPortraitRoutes.push(routes);
  const pending = starts.map((state) => ({ state, incoming: state.portrait, visits: routes ? [] : null }));
  const next = new Map();
  while (pending.length) {
    const { state, incoming, visits } = pending.pop();
    const id = state.sceneId;
    const scene = getScene(id);
    const stage = isCovered(state) ? null : readingPortrait(state).stage;
    if (stage != null) (stagesAtScene[id] ??= new Set()).add(stage);
    let trail = visits;
    if (visits && stage != null) trail = [...visits, { id, stage }];
    if (trail && (state.chapterComplete || id === "c3-the-old-schoolroom")) {
      if (!routes.has(incoming)) routes.set(incoming, []);
      routes.get(incoming).push({
        outgoing: state.portrait,
        visits: trail,
        choices: state.choices.filter((choice) => decisions.includes(choice.sceneId)),
        outcome: fate && state.storyFacts[fate]
      });
      trail = null;
    }
    if (state.chapterComplete) {
      if (fate) {
        const key = state.choices.filter((choice) => decisions.includes(choice.sceneId)).map((choice) => choice.choiceId).join("|");
        const outcome = state.storyFacts[fate];
        const previous = fateTables[fate].table[key];
        if (!outcome || (previous && previous !== outcome)) throw new Error("Unresolved chapter outcome: " + id);
        fateTables[fate].table[key] = outcome;
      }
      const following = nextChapterAfter(chapter.id);
      if (following) {
        const result = storyMoves.continueToChapter(state, following.id);
        if (!result.ok) throw new Error("Locked chapter: " + following.id);
        const entering = result.state;
        next.set(entering.portrait + "/" + readingPortrait(entering).stage, entering);
      }
      continue;
    }
    const moves = scene.choices
      ? scene.choices.map((choice) => storyMoves.choose(state, id, choice.id))
      : [storyMoves.continueFromScene(state, id)];
    for (const move of moves) {
      if (!move.ok || sceneIndex[move.state.sceneId] <= sceneIndex[id]) throw new Error("Unexpected transition at " + id);
      sceneOrder.slice(sceneIndex[id] + 1, sceneIndex[move.state.sceneId]).forEach((item) => skipped.add(item));
      pending.push({ state: move.state, incoming, visits: trail });
    }
  }
  starts = [...next.values()];
}
const optionalScenes = [...skipped];

// Where a fate is first fixed for the reader.
const fateEstablishedAt = {
  sibylOutcome: "c2-the-morning-after",
  basilOutcome: "c5-after-the-door",
  chapterSixOutcome: "c6-what-remains"
};

const portraits = [0, 1, 2, 3, 4, 5, 6].map((stage) => ({
  id: "portrait-" + stage,
  kind: "portrait",
  stage,
  src: STORY_DATA.assets.portraitStages[stage],
  alt: portraitStageText(stage),
  description: portraitDescription(stage)
}));
const artwork = [];
for (const group of [STORY_DATA.assets.chapterTwo.characters, STORY_DATA.assets.chapterTwo.locations, STORY_DATA.assets.chapterThree.locations]) {
  for (const [id, asset] of Object.entries(group)) {
    if (!visualScenes[id]?.length) throw new Error("artwork without a scene: " + id);
    artwork.push({ id, kind: "artwork", src: asset.src, alt: asset.alt, description: asset.alt, scenes: visualScenes[id], firstScene: visualScenes[id][0] });
  }
}

const activityRules = {};
for (const activity of READING_ACTIVITY_DATA.activities) {
  const rule = ACTIVITY_CONTEXT_RULES[activity.id];
  if (!rule) throw new Error("activity without a context rule: " + activity.id);
  activityRules[activity.id] = { relevant: rule.relevant, required: rule.required, evolving: rule.evolving, title: LITERARY_TITLES[activity.id] };
}

export const catalog = {
  title: STORY_DATA.title,
  chapters: STORY_DATA.chapters.map((chapter) => ({
    id: chapter.id,
    number: chapter.number,
    title: chapter.title,
    subtitle: chapter.subtitle,
    firstScene: chapter.firstScene,
    teacherNotes: chapter.teacherNotes
  })),
  scenes,
  sceneOrder,
  glossary: STORY_DATA.glossary,
  assets: {
    portraits: STORY_DATA.assets.portraitStages,
    chapterTwo: STORY_DATA.assets.chapterTwo,
    chapterThree: STORY_DATA.assets.chapterThree
  },
  illustrations: [...portraits, ...artwork],
  activities: READING_ACTIVITY_DATA.activities,
  activityRules,
  studentLanguageNote: READING_ACTIVITY_DATA.studentLanguageNote,
  thoughts: INNER_VOICE_THOUGHTS,
  silentScenes: SILENT_SCENE_IDS,
  rules: {
    flags,
    choiceEffects,
    sceneEffects,
    optionalScenes,
    fates: FATES,
    fateEstablishedAt,
    fateTables,
    earlyPortraitRoutes,
    chapterFourStances: CHAPTER_FOUR_CHOICE_CLASSIFICATION,
    stagesAtScene: Object.fromEntries(Object.entries(stagesAtScene).map(([id, set]) => [id, [...set].sort()]))
  }
};
