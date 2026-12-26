// A confirmed class reading may describe only part of a path. Missing
// decisions never default to the choices of an individual reader.
import { catalog } from "./catalog.js";
import { applyEffects, portraitStageForValue } from "../game-engine.js";
import { STORY_FACT_KEYS } from "../game-state.js";
import { chapterFourBehaviourProfile, CHAPTER_FOUR_BEHAVIOUR_PROFILES } from "../chapter-four-behaviour.js";
import { thoughtAnchorIndex } from "../inner-voice.js";

const YES = "yes";
const NO = "no";
const OPEN_UNKNOWN = "open-unknown";
const OPEN_MIXED = "open-mixed";
const FACT_KEYS = catalog.rules.fates;
const CHOICE_FACTS = { actChoice: "c6-a-new-life", motiveChoice: "c6-the-test-of-motive" };

function own(object, key) {
  return object != null && typeof key === "string" && Object.prototype.hasOwnProperty.call(object, key);
}

let indexCache = null;
function indexes() {
  const source = catalog;
  if (indexCache && indexCache.source === source) return indexCache;
  const choiceScenes = {};
  const decisionScenes = [];
  for (const id of source.sceneOrder) {
    const scene = source.scenes[id];
    if (scene.choices.length) decisionScenes.push(id);
    for (const choice of scene.choices) {
      if (!own(choiceScenes, choice.id)) choiceScenes[choice.id] = [];
      choiceScenes[choice.id].push(id);
    }
  }
  const fateValues = {};
  for (const key of FACT_KEYS) fateValues[key] = [...new Set(Object.values(source.rules.fateTables[key].table))];
  indexCache = { source, choiceScenes, decisionScenes, fateValues };
  return indexCache;
}

function scene(id) {
  const source = catalog;
  return own(source.scenes, id) ? source.scenes[id] : null;
}

function sceneIndex(id) {
  const item = scene(id);
  return item ? item.index : -1;
}

function activity(id) {
  if (typeof id !== "string") return null;
  return catalog.activities.find((item) => item.id === id) || null;
}

function illustration(id) {
  if (typeof id !== "string") return null;
  return catalog.illustrations.find((item) => item.id === id) || null;
}

function emptyContext() {
  const facts = {};
  FACT_KEYS.forEach((key) => { facts[key] = "unknown"; });
  return {
    complete: false,
    chapterId: "chapter-1",
    reachedScenes: [],
    facts,
    pathMode: "unknown",
    availablePortraits: [],
    bookFinished: "unknown",
    sensitiveMode: "unknown",
    choices: {}
  };
}

// Sharing an excerpt gives access only to that excerpt via excerpts.js.
// Keep this legacy entry point inert even for callers passing whole scene IDs.
function withSharedScenes(context) {
  return context;
}

function reached(context, sceneId) {
  return Array.isArray(context?.reachedScenes) && context.reachedScenes.includes(sceneId);
}

function pathGate(context) {
  if (context?.pathMode === "specific") return null;
  return context?.pathMode === "mixed" ? OPEN_MIXED : OPEN_UNKNOWN;
}

function isOpen(value) {
  return value !== YES && value !== NO;
}

function statusOf(value) {
  if (value === YES) return "confirmed";
  if (value === NO || value === OPEN_MIXED) return "incompatible";
  return "unknown";
}

// A decision counts only when the class shares one path, has read the decision scene,
// and the confirmed choice really belongs to that scene.
function confirmedChoice(context, sceneId) {
  if (pathGate(context)) return null;
  const item = scene(sceneId);
  if (!item || !reached(context, sceneId) || !own(context.choices, sceneId)) return null;
  const value = context.choices[sceneId];
  return item.choices.some((choice) => choice.id === value) ? value : null;
}

// An explicit outcome can coexist with missing decisions, but at least one
// real combination must still be compatible with every supplied decision.
function possibleFate(context, key, value) {
  const { scenes, table } = catalog.rules.fateTables[key];
  const choices = scenes.map((id) => confirmedChoice(context, id));
  if (choices.every(Boolean)) return table[choices.join("|")] === value;
  return Object.entries(table).some(([row, outcome]) =>
    outcome === value && row.split("|").every((choice, index) => !choices[index] || choice === choices[index]));
}

function factValue(context, key, at) {
  const gate = pathGate(context);
  if (gate) return { known: false, why: gate };
  if (!own(STORY_FACT_KEYS, key)) return { known: false, why: OPEN_UNKNOWN };
  const source = catalog;
  if (FACT_KEYS.includes(key)) {
    const established = source.rules.fateEstablishedAt[key];
    if (key === "chapterSixOutcome" && context.bookFinished !== true) return { known: false, why: OPEN_UNKNOWN };
    if (at < sceneIndex(established)) return { known: false, why: OPEN_UNKNOWN };
    if (!reached(context, established)) return { known: false, why: OPEN_UNKNOWN };
    const value = own(context.facts, key) ? context.facts[key] : "unknown";
    if (!indexes().fateValues[key].includes(value) || !possibleFate(context, key, value)) return { known: false, why: OPEN_UNKNOWN };
    return { known: true, value };
  }
  let value = null;
  let known = false;
  for (const id of source.sceneOrder) {
    const index = sceneIndex(id);
    if (index > at) break;
    if (own(source.rules.sceneEffects, id) && own(source.rules.sceneEffects[id].facts, key) && reached(context, id)) {
      value = source.rules.sceneEffects[id].facts[key];
      known = true;
    }
    if (index === at || !own(source.rules.choiceEffects, id)) continue;
    const options = source.rules.choiceEffects[id];
    if (!Object.keys(options).some((choiceId) => own(options[choiceId].facts, key))) continue;
    const chosen = confirmedChoice(context, id);
    if (!chosen) { known = false; continue; }
    if (own(options[chosen].facts, key)) { value = options[chosen].facts[key]; known = true; }
  }
  return known ? { known: true, value } : { known: false, why: OPEN_UNKNOWN };
}

function flagValue(context, name, at) {
  const gate = pathGate(context);
  if (gate) return gate;
  if (!own(catalog.rules.flags, name)) return OPEN_UNKNOWN;
  const setters = catalog.rules.flags[name].filter((item) => sceneIndex(item.sceneId) < at);
  if (!setters.length) return OPEN_UNKNOWN;
  let open = false;
  for (const sceneId of [...new Set(setters.map((item) => item.sceneId))]) {
    const chosen = confirmedChoice(context, sceneId);
    if (!chosen) { open = true; continue; }
    if (setters.some((item) => item.sceneId === sceneId && item.choiceId === chosen)) return YES;
  }
  return open ? OPEN_UNKNOWN : NO;
}

function portraitTotals(context, at) {
  let totals = new Set([0]);
  for (const id of indexes().decisionScenes) {
    if (sceneIndex(id) >= at) break;
    const chosen = confirmedChoice(context, id);
    const options = catalog.rules.choiceEffects[id];
    const effects = chosen ? [options[chosen]] : Object.values(options);
    const next = new Set();
    for (const portrait of totals) {
      for (const effect of effects) next.add(applyEffects({ portrait, conscience: 0, reputation: 0 }, effect).portrait);
    }
    totals = next;
  }
  return [...totals];
}

function profileValue(context, value, at) {
  const gate = pathGate(context);
  if (gate) return gate;
  const stances = catalog.rules.chapterFourStances;
  if (!Object.values(CHAPTER_FOUR_BEHAVIOUR_PROFILES).includes(value)) return OPEN_UNKNOWN;
  let rows = [[]];
  for (const id of indexes().decisionScenes) {
    if (sceneIndex(id) >= at) break;
    const options = scene(id).choices.filter((choice) => own(stances, choice.id));
    if (!options.length) continue;
    const chosen = confirmedChoice(context, id);
    const possible = chosen ? [chosen] : scene(id).choices.map((choice) => choice.id);
    rows = rows.flatMap((row) => possible.map((choiceId) => [...row, { sceneId: id, choiceId }]));
  }
  const profiles = new Set(rows.map((choices) => chapterFourBehaviourProfile({ choices })));
  if (!profiles.has(value)) return NO;
  return profiles.size === 1 ? YES : OPEN_UNKNOWN;
}

function choiceValue(context, condition, at) {
  const gate = pathGate(context);
  if (gate) return gate;
  if (!own(indexes().choiceScenes, condition.id)) return OPEN_UNKNOWN;
  if (condition.sceneId != null && !indexes().choiceScenes[condition.id].includes(condition.sceneId)) return OPEN_UNKNOWN;
  const all = typeof condition.sceneId === "string"
    ? [condition.sceneId]
    : (own(indexes().choiceScenes, condition.id) ? indexes().choiceScenes[condition.id] : []);
  if (!all.some((id) => sceneIndex(id) < at)) return OPEN_UNKNOWN;
  let open = false;
  for (const sceneId of all) {
    const index = sceneIndex(sceneId);
    if (index < 0 || index >= at) continue;
    const chosen = confirmedChoice(context, sceneId);
    if (!chosen) { open = true; continue; }
    if (chosen === condition.id) return YES;
  }
  return open ? OPEN_UNKNOWN : NO;
}

function firstOpen(values) {
  return values.includes(OPEN_MIXED) ? OPEN_MIXED : OPEN_UNKNOWN;
}

// Three-valued evaluation. An open value never becomes "yes", also not through negation.
function evaluate(condition, context, at) {
  if (condition == null) return OPEN_UNKNOWN;
  if (!context || context.complete !== true) return OPEN_UNKNOWN;
  if (typeof condition !== "object" || Array.isArray(condition)) return OPEN_UNKNOWN;
  const position = Number.isFinite(at) ? at : Number.MAX_SAFE_INTEGER;
  switch (condition.type) {
    case "always": return YES;
    case "never": return NO;
    case "fact": {
      if (!own(STORY_FACT_KEYS, condition.key) || !STORY_FACT_KEYS[condition.key].includes(condition.value)) return OPEN_UNKNOWN;
      const fact = factValue(context, condition.key, position);
      if (!fact.known) return fact.why;
      return fact.value === condition.value ? YES : NO;
    }
    case "factIn": {
      if (!own(STORY_FACT_KEYS, condition.key) || !Array.isArray(condition.values) || !condition.values.length ||
          condition.values.some((item) => !STORY_FACT_KEYS[condition.key].includes(item))) return OPEN_UNKNOWN;
      const fact = factValue(context, condition.key, position);
      if (!fact.known) return fact.why;
      return Array.isArray(condition.values) && condition.values.includes(fact.value) ? YES : NO;
    }
    case "flag": {
      if (condition.value !== undefined && typeof condition.value !== "boolean") return OPEN_UNKNOWN;
      const value = flagValue(context, condition.name, position);
      if (isOpen(value) || condition.value !== false) return value;
      return value === YES ? NO : YES;
    }
    case "minPortrait": {
      if (!Number.isInteger(condition.value)) return OPEN_UNKNOWN;
      const gate = pathGate(context);
      if (gate) return gate;
      const totals = portraitTotals(context, position);
      if (totals.every((value) => value >= condition.value)) return YES;
      return totals.some((value) => value >= condition.value) ? OPEN_UNKNOWN : NO;
    }
    case "profile": return profileValue(context, condition.value, position);
    case "choice": return choiceValue(context, condition, position);
    case "all": {
      const values = (Array.isArray(condition.checks) ? condition.checks : []).map((item) => evaluate(item, context, position));
      if (!values.length) return OPEN_UNKNOWN;
      if (values.includes(NO)) return NO;
      return values.some(isOpen) ? firstOpen(values) : YES;
    }
    case "any": {
      const values = (Array.isArray(condition.checks) ? condition.checks : []).map((item) => evaluate(item, context, position));
      if (!values.length) return OPEN_UNKNOWN;
      if (values.includes(YES)) return YES;
      return values.some(isOpen) ? firstOpen(values) : NO;
    }
    case "not": {
      if (condition.check == null) return OPEN_UNKNOWN;
      const inner = evaluate(condition.check, context, position);
      if (isOpen(inner)) return inner;
      return inner === YES ? NO : YES;
    }
    default: return OPEN_UNKNOWN;
  }
}

function matchesCondition(condition, context, sceneId) {
  return statusOf(evaluate(condition, context, sceneId ? sceneIndex(sceneId) : undefined));
}

function sceneState(context, sceneId) {
  if (!context || context.complete !== true) return "unknown";
  if (!scene(sceneId) || !reached(context, sceneId)) return "unusable";
  if (sceneId === "c6-what-remains" && context.bookFinished !== true) return context.bookFinished === false ? "unusable" : "unknown";
  if (catalog.rules.optionalScenes.includes(sceneId)) {
    if (context.pathMode !== "specific") return context.pathMode === "mixed" ? "incompatible" : "unknown";
    if (sceneId === "c1-hidden-canvas" && confirmedChoice(context, "c1-portrait-unveiled") === "turn-away") return "incompatible";
  }
  return "confirmed";
}

// Confirmation is necessary for every portrait. It cannot reveal a future
// stage, contradict a known early path or override the restored final image.
function possibleStage(context, sceneId, stage) {
  const stages = catalog.rules.stagesAtScene[sceneId];
  if (!Array.isArray(stages) || !stages.includes(stage)) return false;
  if (stages.length === 1) return true;
  if (sceneId === "c6-what-remains") {
    const ending = factValue(context, "chapterSixOutcome", sceneIndex(sceneId));
    return ending.known && stage === (ending.value === "portrait-destroyed" ? 0 : 6);
  }
  return portraitTotals(context, sceneIndex(sceneId)).some((value) => stage === portraitStageForValue(value));
}

// Keep only histories in which *one* route can witness the requested forms.
// Each frontier entry is the book's actual incoming score and a mask of
// explicitly visited stages. Optional visits never establish a form by default.
function jointlyVisible(context) {
  const wanted = (context.availablePortraits || []).reduce((n,i) => i===1 || i===2 ? n | (1 << i) : n, 0);
  if (!wanted) return true;
  const visited = new Set(context.reachedScenes);
  const known = context.pathMode === "specific" ? context.choices || {} : {};
  const outcome = context.facts?.sibylOutcome;
  let frontier = new Map([[0, new Set([0])]]);
  for (const routes of catalog.rules.earlyPortraitRoutes) {
    const next = new Map();
    for (const [incoming, masks] of frontier) {
      for (const row of routes.get(incoming) || []) {
        if (row.choices.some(({sceneId,choiceId}) =>
          visited.has(sceneId) && known[sceneId] && known[sceneId] !== "unknown" && known[sceneId] !== choiceId)) continue;
        if (row.outcome && outcome && outcome !== "unknown" && row.outcome !== outcome) continue;
        if (row.choices.some(c => c.sceneId === "c1-portrait-unveiled" && c.choiceId === "turn-away") &&
            visited.has("c1-hidden-canvas")) continue;
        let seen = 0;
        for (const {id,stage} of row.visits) if (visited.has(id)) seen |= 1 << stage;
        if (!next.has(row.outgoing)) next.set(row.outgoing, new Set());
        for (const mask of masks) next.get(row.outgoing).add(mask | seen);
      }
    }
    frontier = next;
  }
  return [...frontier.values()].some(masks => [...masks].some(mask => (mask & wanted) === wanted));
}

function portraitState(context, stage) {
  if (stage === 6 && context?.bookFinished !== true) return "unknown";
  return stageSeen(context, stage);
}

// S50 belongs to The Last Proof and precedes the final decision. Its
// production stage requirement is independent of projecting the final image.
function stageSeen(context, stage) {
  if (!context || context.complete !== true) return "unknown";
  if (!Array.isArray(context.availablePortraits) || context.availablePortraits.length === 0) return "unknown";
  if (!context.availablePortraits.includes(stage) || !jointlyVisible(context)) return "unusable";
  if (!context.reachedScenes?.some((id) => sceneState(context, id) === "confirmed" && possibleStage(context, id, stage))) return "unusable";
  if ((stage === 1 || stage === 2) && context.pathMode !== "specific") {
    return context.pathMode === "mixed" ? "incompatible" : "unknown";
  }
  return "confirmed";
}

// Sensitive content follows the confirmed sensitive-content mode of the class.
// "applies" means the warned branch is confirmed for the whole class.
function sensitiveState(context, sceneId) {
  const item = scene(sceneId);
  if (!item) return { applies: NO, status: "confirmed" };
  const conditions = [];
  if (item.contentWarning) conditions.push(item.contentWarning.when);
  item.segments.forEach((part) => { if (part.sensitive) conditions.push(part.when || { type: "always" }); });
  if (!conditions.length) return { applies: NO, status: "confirmed" };
  const applies = evaluate({ type: "any", checks: conditions }, context, item.index);
  if (applies !== YES) return { applies, status: "confirmed" };
  const mode = context.sensitiveMode;
  return { applies, status: mode === "full" || mode === "shorter" ? "confirmed" : "unknown" };
}

// The text of a scene that is safely common to the whole class.
function sceneText(sceneId, context) {
  const state = sceneState(context, sceneId);
  if (state !== "confirmed") return { status: state, reason: "scene", paragraphs: [], withheld: 0 };
  const sensitive = sensitiveState(context, sceneId);
  if (sensitive.status !== "confirmed") return { status: "unknown", reason: "sensitive", paragraphs: [], withheld: 0 };
  const item = scene(sceneId);
  const paragraphs = [];
  let withheld = 0;
  for (const part of item.segments) {
    if (part.when) {
      const value = evaluate(part.when, context, item.index);
      if (value !== YES) { if (isOpen(value)) withheld += 1; continue; }
    }
    let text = part.text;
    if (part.sensitive) {
      if (context.sensitiveMode === "shorter") text = typeof part.shortText === "string" ? part.shortText : null;
      else if (context.sensitiveMode !== "full") text = null;
      if (text === null) continue;
      paragraphs.push(text);
      continue;
    }
    if (Array.isArray(part.readings)) {
      for (const reading of part.readings) {
        const value = evaluate(reading.when, context, item.index);
        if (value === YES) { text = reading.text; break; }
        if (isOpen(value)) { text = null; break; }
      }
      if (text === null) { withheld += 1; continue; }
    }
    paragraphs.push(text);
  }
  return { status: "confirmed", reason: null, paragraphs, withheld, sensitiveApplies: sensitive.applies === YES };
}

function factRequirement(context, key, expected, at) {
  if (key === "readingMode") {
    const mode = context.sensitiveMode;
    if (mode !== "full" && mode !== "shorter") return "unknown";
    return expected !== true && expected !== mode ? "incompatible" : "confirmed";
  }
  if (key === "portraitStage") {
    if (expected !== true) return portraitState(context, expected);
    if (!Array.isArray(context.availablePortraits) || !context.availablePortraits.length) return "unknown";
    const host = catalog.sceneOrder[at];
    return context.availablePortraits.some((stage) => portraitState(context, stage) === "confirmed" &&
      (!host || possibleStage(context, host, stage))) ? "confirmed" : "unknown";
  }
  if (own(CHOICE_FACTS, key)) {
    const gate = pathGate(context);
    if (gate) return statusOf(gate);
    const chosen = confirmedChoice(context, CHOICE_FACTS[key]);
    if (!chosen) return "unknown";
    return expected !== true && expected !== chosen ? "incompatible" : "confirmed";
  }
  const fact = factValue(context, key, at);
  if (!fact.known) return statusOf(fact.why);
  if (fact.value === null) return "unknown";
  return expected !== true && expected !== fact.value ? "incompatible" : "confirmed";
}

function classifyRequirement(context, requirement) {
  if (!context || context.complete !== true) return "unknown";
  const needs = requirement && typeof requirement === "object" ? requirement : {};
  if (needs.invalid === true) return "unusable";
  if (needs.bookFinished === true && context.bookFinished !== true) {
    return context.bookFinished === "unknown" ? "unknown" : "unusable";
  }
  const sceneIds = [];
  if (typeof needs.sceneId === "string") sceneIds.push(needs.sceneId);
  else if (needs.sceneId != null) return "unusable";
  if (Array.isArray(needs.sceneIds)) needs.sceneIds.forEach((id) => { if (!sceneIds.includes(id)) sceneIds.push(id); });
  for (const id of sceneIds) {
    const state = sceneState(context, id);
    if (state !== "confirmed") return state;
    const sensitive = sensitiveState(context, id);
    if (sensitive.status !== "confirmed") return sensitive.status;
  }
  if (needs.portraitStage != null) {
    const state = portraitState(context, needs.portraitStage);
    if (state !== "confirmed") return state;
  }
  if (needs.choiceScene && !confirmedChoice(context, needs.choiceScene)) return statusOf(pathGate(context) || OPEN_UNKNOWN);
  const at = needs.hostScene ? sceneIndex(needs.hostScene)
    : sceneIds.length ? Math.max(...sceneIds.map(sceneIndex)) : Number.MAX_SAFE_INTEGER;
  const facts = needs.facts && typeof needs.facts === "object" ? needs.facts : {};
  for (const key of Object.keys(facts)) {
    const state = factRequirement(context, key, facts[key], at);
    if (state !== "confirmed") return state;
  }
  if (needs.sharedOnly && context.pathMode !== "specific") return "incompatible";
  if (needs.sensitive === true && context.sensitiveMode !== "full" && context.sensitiveMode !== "shorter") return "unknown";
  return "confirmed";
}

const SCENE_TYPES = ["reading", "vocabulary", "comprehension"];

// Conditions come only from the trusted catalog: scene, activity, and illustration identifiers.
// A "requires" property supplied by a lesson file is never read.
function trustedRequirement(block) {
  if (!block || typeof block !== "object") return { invalid: true };
  const requirement = { sceneIds: [], facts: {} };
  const sceneId = own(block, "sceneId") && block.sceneId != null
    ? block.sceneId
    : (block.requires && typeof block.requires.sceneId === "string" ? block.requires.sceneId : null);
  if (sceneId != null) {
    if (!scene(sceneId)) return { invalid: true };
    requirement.sceneIds.push(sceneId);
  }
  if (own(block, "activityId") && block.activityId != null) {
    const item = activity(block.activityId);
    if (!item) return { invalid: true };
    requirement.sceneIds.push(item.hostScene);
    requirement.hostScene = item.hostScene;
    if (item.requiresChoiceScene) requirement.choiceScene = item.requiresChoiceScene;
    if (item.requiresFact) requirement.facts[item.requiresFact] = true;
    catalog.activityRules[item.id].required.forEach((key) => { requirement.facts[key] = true; });
    if (item.portraitStage) requirement.portraitStage = item.portraitStage;
    if (item.requiresFinished) requirement.bookFinished = true;
  }
  if (own(block, "illustrationId") && block.illustrationId != null) {
    const item = illustration(block.illustrationId);
    if (!item) return { invalid: true };
    if (item.kind === "portrait") requirement.portraitStage = item.stage;
    else requirement.sceneIds.push(item.firstScene);
  }
  if (block.type === "illustration" && !illustration(block.illustrationId)) return { invalid: true };
  if (SCENE_TYPES.includes(block.type) && !scene(sceneId)) return { invalid: true };
  if (block.type === "interpretation" && !activity(block.activityId) && !scene(sceneId)) return { invalid: true };
  return requirement;
}

function blockStatus(block, context) {
  return classifyRequirement(context, trustedRequirement(block));
}

function resolveBlock(block, context) {
  if (!block || typeof block !== "object") return { status: "unusable", block: null, usedAlternative: false };
  const status = blockStatus(block, context);
  if (status === "confirmed") return { status, block, usedAlternative: false };
  const alternative = block.alternative;
  if (alternative && typeof alternative === "object") {
    const alternativeStatus = blockStatus(alternative, context);
    if (alternativeStatus === "confirmed") return { status: "confirmed", block: alternative, usedAlternative: true, originalStatus: status };
    return { status: alternativeStatus, block: null, usedAlternative: false, originalStatus: status };
  }
  return { status, block: null, usedAlternative: false, originalStatus: status };
}

function thoughtCondition(thought, context) {
  return evaluate(thought.condition, context, sceneIndex(thought.sceneId));
}

function thoughtAvailability(thought, context) {
  if (!catalog.thoughts.includes(thought)) return "unusable";
  const state = sceneState(context, thought.sceneId);
  if (state !== "confirmed") return state;
  if (!Array.isArray(context.availablePortraits) || context.availablePortraits.length === 0) return "unknown";
  const stages = thought.stages.map((stage) => possibleStage(context, thought.sceneId, stage)
    ? stageSeen(context, stage) : "unusable");
  if (!stages.includes("confirmed")) return stages.includes("unknown") ? "unknown" : stages.includes("incompatible") ? "incompatible" : "unusable";
  const text = sceneText(thought.sceneId, context);
  if (text.status !== "confirmed") return text.status;
  const value = thoughtCondition(thought, context);
  if (value !== YES) return statusOf(value);
  if (thought.scene === "S46") {
    const earlier = catalog.thoughts.find((item) => item.scene === "S45");
    const earlierValue = earlier ? evaluate(earlier.condition, context, sceneIndex(thought.sceneId)) : NO;
    if (earlierValue === YES) return "incompatible";
    if (isOpen(earlierValue)) return statusOf(earlierValue);
  }
  if (thoughtAnchorIndex(thought, text.paragraphs) < 0) return "unknown";
  return "confirmed";
}

// The one thought object used for both the recording and its text alternative.
function selectThought(sceneId, context) {
  if (typeof sceneId !== "string") return null;
  const thought = catalog.thoughts.find((item) => item.sceneId === sceneId);
  return thought && thoughtAvailability(thought, context) === "confirmed" ? thought : null;
}

function evidenceCondition(condition, entry, context) {
  if (condition === "always" || condition == null || condition === "") return true;
  if (condition === "storyFinished") return context.bookFinished === true;
  if (condition === "s50") {
    const thought = catalog.thoughts.find((item) => item.scene === "S50");
    return thoughtAvailability(thought, context) === "confirmed";
  }
  const stage = /^portraitStage>=([3-6])$/.exec(String(condition));
  if (stage) return [3, 4, 5, 6].some((value) => value >= Number(stage[1]) && portraitState(context, value) === "confirmed");
  const fact = /^(sibylOutcome|basilOutcome|chapterSixOutcome)=([a-z-]+)$/.exec(String(condition));
  if (fact) return evaluate({ type: "fact", key: fact[1], value: fact[2] }, context, sceneIndex(entry.sceneId)) === YES;
  return false;
}

// Possible evidence: only sentences the whole class has really read.
function evidenceFor(activityId, context) {
  const item = activity(activityId);
  if (!item || !context || context.complete !== true) return [];
  return item.evidence.filter((entry) => {
    if (!evidenceCondition(entry.condition, entry, context)) return false;
    const text = sceneText(entry.sceneId, context);
    return text.status === "confirmed" && text.paragraphs.some((paragraph) => paragraph.includes(entry.text));
  }).map((entry) => ({ text: entry.text, sceneId: entry.sceneId }));
}

function sentenceAvailable(sceneId, sentence, context) {
  const text = sceneText(sceneId, context);
  return text.status === "confirmed" && text.paragraphs.some((paragraph) => paragraph.includes(sentence));
}

function message(cs, en) {
  return { cs, en };
}

// Consistency of the confirmed class context. Nothing is filled in here.
function validateContext(context) {
  const source = catalog;
  const errors = [];
  const warnings = [];
  const scenes = Array.isArray(context.reachedScenes) ? context.reachedScenes : [];
  const title = (id) => scene(id) ? scene(id).title : id;
  if (!["unknown", "mixed", "specific"].includes(context.pathMode)) errors.push(message("Neznámá hodnota příběhové cesty.", "Unknown story-path value."));
  if (!["unknown", "full", "shorter"].includes(context.sensitiveMode)) errors.push(message("Neznámý režim citlivého obsahu.", "Unknown sensitive-content mode."));
  scenes.forEach((id) => { if (!scene(id)) errors.push(message("Neznámá scéna v kontextu.", "Unknown scene in the context.")); });
  const known = scenes.filter((id) => scene(id));
  const last = known.reduce((max, id) => Math.max(max, sceneIndex(id)), -1);
  const missing = source.sceneOrder.filter((id) => sceneIndex(id) < last && !known.includes(id) && !source.rules.optionalScenes.includes(id));
  if (missing.length) {
    errors.push(message(
      "Potvrzené scény na sebe nenavazují. Kniha se čte popořadě; chybí: " + missing.slice(0, 4).map(title).join(", ") + (missing.length > 4 ? " a další (" + (missing.length - 4) + ")" : "") + ".",
      "The confirmed scenes are not continuous. The book is read in order; missing: " + missing.slice(0, 4).map(title).join(", ") + (missing.length > 4 ? " and " + (missing.length - 4) + " more" : "") + "."
    ));
  }
  const specific = context.pathMode === "specific";
  if (known.includes("c1-hidden-canvas") && context.choices?.["c1-portrait-unveiled"] === "turn-away") {
    errors.push(message("Volba nevede ke skrytému obrazu.", "The confirmed choice bypasses the hidden canvas."));
  }
  for (const key of FACT_KEYS) {
    const value = own(context.facts, key) ? context.facts[key] : "unknown";
    if (value === "unknown") continue;
    if (!indexes().fateValues[key].includes(value)) { errors.push(message("Neznámá hodnota osudu nebo zakončení.", "Unknown fate or ending value.")); continue; }
    if (!specific) { errors.push(message("Osud postavy nebo zakončení lze potvrdit jen tehdy, když celá třída četla stejnou cestu.", "A fate or an ending can be confirmed only when the whole class read the same path.")); continue; }
    const established = source.rules.fateEstablishedAt[key];
    if (!known.includes(established)) {
      errors.push(message("Potvrzený osud nebo zakončení předbíhá četbu: třída ještě nečetla scénu „" + title(established) + "“.", "A confirmed fate or ending runs ahead of the reading: the class has not read the scene “" + title(established) + "”."));
    }
    if (!possibleFate(context, key, value)) errors.push(message("Potvrzená rozhodnutí vedou v knize k jinému osudu nebo zakončení, než jaké je potvrzeno.", "The confirmed decisions lead to a different fate or ending in the book than the one confirmed."));
  }
  const choices = context.choices && typeof context.choices === "object" ? context.choices : {};
  for (const id of Object.keys(choices)) {
    const value = choices[id];
    if (value == null || value === "unknown") continue;
    const item = scene(id);
    if (!item || !item.choices.some((choice) => choice.id === value)) { errors.push(message("Potvrzené rozhodnutí do knihy nepatří.", "A confirmed decision does not belong to the book.")); continue; }
    if (!specific) { errors.push(message("Rozhodnutí lze potvrdit jen tehdy, když celá třída četla stejnou cestu.", "Decisions can be confirmed only when the whole class read the same path.")); continue; }
    if (!known.includes(id)) errors.push(message("Potvrzené rozhodnutí předbíhá četbu: třída ještě nečetla scénu „" + item.title + "“.", "A confirmed decision runs ahead of the reading: the class has not read the scene “" + item.title + "”."));
  }
  const portraits = Array.isArray(context.availablePortraits) ? context.availablePortraits : [];
  for (const stage of portraits) {
    if (!Number.isInteger(stage) || stage < 0 || stage > 6) { errors.push(message("Neznámá podoba portrétu.", "Unknown portrait form.")); continue; }
    if (!known.some((id) => possibleStage(context, id, stage))) {
      errors.push(message("Podoba portrétu " + stage + " ještě nemohla být odhalena: třída nečetla scénu, kde se ukazuje.", "Portrait form " + stage + " cannot have been revealed yet: the class has not read a scene where it is shown."));
    }
  }
  if (!errors.length && !jointlyVisible(context)) {
    errors.push(message("Vybrané podoby portrétu nelze vidět společně na potvrzené cestě.", "The confirmed reading cannot include all selected portrait forms."));
  }
  const lastScene = source.sceneOrder[source.sceneOrder.length - 1];
  if (context.bookFinished === true && !known.includes(lastScene)) errors.push(message("Kniha je označena jako dočtená, ale poslední scéna není potvrzená.", "The book is marked as finished, but the last scene is not confirmed."));
  if (context.bookFinished === false && known.includes(lastScene)) errors.push(message("Poslední scéna je potvrzená, ale kniha je označena jako nedočtená.", "The last scene is confirmed, but the book is marked as not finished."));
  if (context.bookFinished !== true && own(context.facts, "chapterSixOutcome") && context.facts.chapterSixOutcome !== "unknown" && context.bookFinished === false) {
    errors.push(message("Zakončení je potvrzené, ale kniha je označena jako nedočtená.", "An ending is confirmed, but the book is marked as not finished."));
  }
  if (!errors.length) {
    const probe = { ...context, complete: true };
    if (known.some((id) => sensitiveState(probe, id).status !== "confirmed")) {
      warnings.push(message("Třída četla větev s upozorněním na citlivý obsah, ale režim citlivého obsahu není potvrzený. Tyto pasáže zůstanou nedostupné.", "The class read a branch with a sensitive-content warning, but the sensitive-content mode is not confirmed. Those passages stay unavailable."));
    }
    if (context.pathMode === "mixed") warnings.push(message("Žáci četli různé cesty. Promítne se jen obsah společný všem cestám.", "Students read different paths. Only content common to every path is presented."));
    if (context.pathMode === "unknown") warnings.push(message("Cesta třídy není potvrzená. Obsah závislý na větvi zůstane nedostupný.", "The class path is not confirmed. Branch-dependent content stays unavailable."));
  }
  return { ok: errors.length === 0, errors, warnings };
}

export const availability = {
  YES,
  NO,
  FACT_KEYS,
  own,
  emptyContext,
  withSharedScenes,
  scene,
  sceneIndex,
  activity,
  illustration,
  indexes,
  confirmedChoice,
  factValue,
  evaluate,
  matchesCondition,
  sceneState,
  portraitState,
  sensitiveState,
  sceneText,
  classifyRequirement,
  trustedRequirement,
  blockStatus,
  resolveBlock,
  thoughtAvailability,
  selectThought,
  evidenceFor,
  sentenceAvailable,
  validateContext
};
