import { documentedHistory } from "./progress-validation.js";
import { STORY_FACT_KEYS } from "./game-state.js";
import { getScene } from "./game-engine.js";
import { chapterFourBehaviourProfile } from "./chapter-four-behaviour.js";
import { readingPortrait } from "./portrait-viewer.js";
import { resolveSceneParagraphs } from "./narrative-resolver.js";
import {
  INNER_VOICE_THOUGHTS,
  thoughtAudioSrc,
  thoughtBySceneId
} from "./inner-voice-catalog.js";

function choiceWasMade(state, choiceId) {
  return Array.isArray(state?.choices)
    && state.choices.some((choice) => choice?.choiceId === choiceId);
}

// S46 negates the whole S45 condition. An unknown required fact
// authorizes neither of those placements.
function requiredFactsKnown(condition, state) {
  if (!condition || typeof condition !== "object") return false;
  if (condition.type === "fact" || condition.type === "factIn") {
    return Object.hasOwn(STORY_FACT_KEYS, condition.key)
      && STORY_FACT_KEYS[condition.key].includes(state.storyFacts?.[condition.key]);
  }
  if (condition.type === "not") return requiredFactsKnown(condition.check, state);
  if (condition.type === "all" || condition.type === "any") {
    return Array.isArray(condition.checks) && condition.checks.every(check => requiredFactsKnown(check, state));
  }
  return ["always", "choice", "profile"].includes(condition.type);
}

export function matchesThoughtCondition(condition, state = {}) {
  return requiredFactsKnown(condition, state) && evaluateThought(condition, state);
}

function evaluateThought(condition, state) {
  if (!condition || typeof condition !== "object") return false;
  if (condition.type === "always") return true;
  if (condition.type === "choice") return choiceWasMade(state, condition.id);
  if (condition.type === "fact") return state.storyFacts?.[condition.key] === condition.value;
  if (condition.type === "factIn") {
    return Array.isArray(condition.values) && condition.values.includes(state.storyFacts?.[condition.key]);
  }
  if (condition.type === "profile") return chapterFourBehaviourProfile(state) === condition.value;
  if (condition.type === "all") {
    return Array.isArray(condition.checks) && condition.checks.every((check) => evaluateThought(check, state));
  }
  if (condition.type === "any") {
    return Array.isArray(condition.checks) && condition.checks.some((check) => evaluateThought(check, state));
  }
  if (condition.type === "not") return !evaluateThought(condition.check, state);
  return false;
}

export function thoughtAnchorIndex(thought, paragraphs = []) {
  if (!thought || !Array.isArray(paragraphs)) return -1;
  return paragraphs.findIndex((paragraph) => thought.anchors.some((anchor) => paragraph.includes(anchor)));
}

function sceneParagraphsFor(sceneId, state, skipSensitive = false) {
  const scene = getScene(sceneId);
  return scene ? resolveSceneParagraphs(scene, state, { skipSensitive }) : [];
}

export function thoughtWouldBeAvailable(thought, state = {}, options = {}) {
  if (!thought || !state) return false;
  if (!thought.stages.includes(readingPortrait(state).stage)) return false;
  if (!matchesThoughtCondition(thought.condition, state)) return false;
  const paragraphs = options.paragraphs ?? sceneParagraphsFor(thought.sceneId, state, options.skipSensitive === true);
  return thoughtAnchorIndex(thought, paragraphs) >= 0;
}

export function availableThought(sceneId, state = {}, paragraphs, options = {}) {
  const thought = thoughtBySceneId(sceneId);
  if (!thought || state?.sceneId !== sceneId || options.warningPending || options.modeKnown === false
      || !documentedHistory(state).has(sceneId)) return null;
  if (thought.scene === "S46") {
    const earlier = thoughtBySceneId("c6-after-the-confrontation");
    if (thoughtWouldBeAvailable(earlier, state, options)) return null;
  }
  if (!thoughtWouldBeAvailable(thought, state, { ...options, paragraphs })) return null;
  const resolved = paragraphs ?? sceneParagraphsFor(sceneId, state, options.skipSensitive === true);
  return {
    thought,
    insertAfter: thoughtAnchorIndex(thought, resolved),
    src: thoughtAudioSrc(thought)
  };
}

export function innerVoiceMarkup(placement, escapeHtml) {
  if (!placement) return "";
  const { thought } = placement;
  const panelId = `inner-voice-panel-${thought.scene}`;
  const textId = `inner-voice-text-${thought.scene}`;
  const lines = thought.en.split("\n").map((line) => escapeHtml(line)).join("<br />");
  return `<aside class="inner-voice" data-inner-voice="${escapeHtml(thought.scene)}" aria-label="A thought">
    <button class="inner-voice-toggle" type="button" data-voice-action="toggle" aria-expanded="false" aria-controls="${panelId}" aria-label="A thought">
      <span class="inner-voice-mirror" aria-hidden="true">
        <svg viewBox="0 0 64 84" focusable="false">
          <ellipse cx="32" cy="34" rx="22" ry="28" fill="none" stroke="currentColor" stroke-width="2.2"/>
          <ellipse cx="32" cy="34" rx="16.5" ry="22" fill="rgba(228,200,135,.08)" stroke="currentColor" stroke-width="1"/>
          <path d="M22 22c4-6 12-8 18-4" fill="none" stroke="rgba(244,234,216,.55)" stroke-width="1.2" stroke-linecap="round"/>
          <path d="M32 62v10" stroke="currentColor" stroke-width="2"/>
          <path d="M22 76h20" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>
          <circle cx="32" cy="8" r="2.2" fill="currentColor"/>
        </svg>
      </span>
      <span class="inner-voice-label">A thought</span>
    </button>
    <div class="inner-voice-panel" id="${panelId}" hidden>
      <div class="inner-voice-actions">
        <button class="subtle-button" type="button" data-voice-action="play" aria-label="Play Dorian's thought">Play</button>
        <button class="subtle-button" type="button" data-voice-action="stop" aria-label="Stop Dorian's thought">Stop</button>
        <button class="subtle-button" type="button" data-voice-action="replay" aria-label="Play again: Dorian's thought">Play again</button>
        <button class="subtle-button" type="button" data-voice-action="text" aria-expanded="false" aria-controls="${textId}" aria-label="Show the words of Dorian's thought">Show the words</button>
      </div>
      <p class="inner-voice-text" id="${textId}" hidden>${lines}</p>
      <p class="inner-voice-status" role="status" aria-live="polite"></p>
    </div>
  </aside>`;
}

export function createInnerVoicePlayer({
  createAudio = () => new Audio(),
  onChange = () => {}
} = {}) {
  let audio = null;
  let sceneId = null;
  let thoughtScene = null;
  let status = "idle";
  let token = 0;
  let textVisible = false;
  let panelOpen = false;

  function snapshot() {
    return { sceneId, thoughtScene, status, textVisible, panelOpen };
  }

  function emit() {
    onChange(snapshot());
  }

  function releaseAudio() {
    if (!audio) return;
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audio.removeAttribute("src");
    try { audio.load(); } catch { /* Reading continues if the element cannot reset. */ }
    audio = null;
  }

  function stopPlayback({ announce = true } = {}) {
    token += 1;
    releaseAudio();
    if (status === "playing" || status === "loading") status = announce ? "stopped" : "idle";
    else if (!announce) status = "idle";
    emit();
  }

  function leaveScene() {
    token += 1;
    releaseAudio();
    sceneId = null;
    thoughtScene = null;
    status = "idle";
    textVisible = false;
    panelOpen = false;
    emit();
  }

  function ensureScene(nextSceneId) {
    if (sceneId && sceneId !== nextSceneId) leaveScene();
    sceneId = nextSceneId;
  }

  async function play(thought, nextSceneId) {
    if (!thought || !nextSceneId) return snapshot();
    ensureScene(nextSceneId);
    if ((status === "playing" || status === "loading") && thoughtScene === thought.scene) {
      return snapshot();
    }
    token += 1;
    const current = token;
    releaseAudio();
    thoughtScene = thought.scene;
    status = "loading";
    emit();
    const element = createAudio();
    audio = element;
    element.preload = "none";
    element.src = thoughtAudioSrc(thought);
    element.onended = () => {
      if (token !== current) return;
      status = "ended";
      emit();
    };
    element.onerror = () => {
      if (token !== current) return;
      releaseAudio();
      status = "error";
      emit();
    };
    try {
      await element.play();
      if (token !== current) {
        element.pause();
        return snapshot();
      }
      status = "playing";
      emit();
    } catch {
      if (token !== current) return snapshot();
      releaseAudio();
      status = "error";
      emit();
    }
    return snapshot();
  }

  return {
    snapshot,
    play,
    replay(thought, nextSceneId) {
      stopPlayback({ announce: false });
      return play(thought, nextSceneId);
    },
    stop() {
      stopPlayback({ announce: true });
    },
    leaveScene,
    ensureScene,
    setPanelOpen(open) {
      panelOpen = Boolean(open);
      emit();
    },
    setTextVisible(visible) {
      textVisible = Boolean(visible);
      emit();
    },
    thoughts: INNER_VOICE_THOUGHTS
  };
}

export function syncInnerVoiceUi(root, playerState) {
  const widget = root?.querySelector?.("[data-inner-voice]");
  if (!widget) return;
  const toggle = widget.querySelector("[data-voice-action='toggle']");
  const panel = widget.querySelector(".inner-voice-panel");
  const text = widget.querySelector(".inner-voice-text");
  const textButton = widget.querySelector("[data-voice-action='text']");
  const status = widget.querySelector(".inner-voice-status");
  const open = playerState.panelOpen === true;
  if (toggle) toggle.setAttribute("aria-expanded", open ? "true" : "false");
  if (panel) panel.hidden = !open;
  if (text) text.hidden = playerState.textVisible !== true;
  if (textButton) {
    const shown = playerState.textVisible === true;
    textButton.setAttribute("aria-expanded", shown ? "true" : "false");
    textButton.textContent = shown ? "Hide the words" : "Show the words";
    textButton.setAttribute("aria-label", shown
      ? "Hide the words of Dorian's thought"
      : "Show the words of Dorian's thought");
  }
  if (!status) return;
  const messages = {
    idle: "",
    loading: "Loading the thought.",
    playing: "Playing Dorian's thought.",
    stopped: "The thought was stopped.",
    ended: "The thought has ended.",
    error: "The recording could not be played. The words remain available."
  };
  status.textContent = messages[playerState.status] ?? "";
}
