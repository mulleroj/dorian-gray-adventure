import { STORY_DATA } from "./story-data.js";
import { glossarySpans } from "./glossary.js";
import { openProgress } from "./progress-store.js";
import { progressUI } from "./progress-ui.js";
import {
  canEnterScene,
  canStartChapter,
  chapterForScene,
  getChapter,
  getScene,
  nextChapterAfter,
  storyMoves
} from "./game-engine.js";
import { contentWarningForScene, resolveSceneParagraphs, resolveStoryNote } from "./narrative-resolver.js";
import { portraitViewerModel, portraitDescription, isCovered, readingPortrait } from "./portrait-viewer.js";
import { scrollToSceneStart } from "./scene-navigation.js";
import { documentedHistory } from "./progress-validation.js";
import { comparisonLines, teacherFacingText } from "./teacher-copy.js";
import {
  availableThought,
  createInnerVoicePlayer,
  innerVoiceMarkup,
  syncInnerVoiceUi
} from "./inner-voice.js";
import { mountReadingActivities, canLeaveReflections } from "./reading-activity-ui.js";
import { createReadersJournal, parseJournalHash } from "./readers-journal-ui.js";

const app = document.querySelector("#app");
const teacherDialog = document.querySelector("#teacher-dialog");
const teacherContent = document.querySelector("#teacher-content");
const portraitDialog = document.querySelector("#portrait-dialog");
const portraitViewerStage = document.querySelector("#portrait-viewer-stage");
const portraitViewerCaption = document.querySelector("#portrait-viewer-caption");
const footerChapter = document.querySelector("#footer-chapter");
const journalButton = document.querySelector("#journal-button");
const quickNoteButton = document.querySelector("#quick-note-button");
const journalReturn = { hash: "", scrollY: 0, focus: null };
const { choose, continueFromScene, continueToChapter, startNewGame } = storyMoves;
const initial = openProgress();
let state = initial.state ?? null;
let contentWarningState = null;
const dialogReturnFocus = new WeakMap();
const portraitViewerState = { stage: 0, mode: "full", imageFailed: false };
const innerVoicePlayer = createInnerVoicePlayer({
  onChange: (playerState) => syncInnerVoiceUi(app, playerState)
});

const escapeHtml = (value) => String(value).replace(/[&<>'"]/g, (character) => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;"
}[character]));

function termsIn(text, terms = []) {
  let output = "";
  let cursor = 0;
  for (const { start, end, term } of glossarySpans(text, terms)) {
    if (!STORY_DATA.glossary[term]) continue;
    output += escapeHtml(text.slice(cursor, start));
    output += `<button class="glossary-term" type="button" aria-expanded="false" data-term="${escapeHtml(term)}">${escapeHtml(text.slice(start, end))}</button>`;
    cursor = end;
  }
  return output + escapeHtml(text.slice(cursor));
}

function sceneParagraphs(scene) {
  const skipSensitive = contentWarningState !== null
    && contentWarningState.sceneId === state.sceneId
    && contentWarningState.skipSensitive === true;
  const paragraphs = resolveSceneParagraphs(scene, state, { skipSensitive });
  const placement = availableThought(state.sceneId, state, paragraphs, { skipSensitive });
  return paragraphs
    .map((paragraph, index) => {
      const html = `<p>${termsIn(paragraph, scene.terms)}</p>`;
      return placement && placement.insertAfter === index
        ? html + innerVoiceMarkup(placement, escapeHtml)
        : html;
    })
    .join("");
}

function valueBar(label, value, detail) {
  const normalized = Math.round((label === "Portrait" ? value / 3 : (value + 3) / 6) * 100);
  return `<div class="stat-row"><div class="stat-label"><span>${label}</span><strong>${value > 0 ? "+" : ""}${value}</strong></div><div class="stat-track" aria-hidden="true"><span data-reading-width="${normalized}"></span></div><small>${detail}</small></div>`;
}

function portraitPlaceholderMarkup(stage) {
  return `<span class="portrait-glow"></span><span class="portrait-head"><span class="portrait-hair"></span><span class="portrait-face"></span><span class="portrait-neck"></span></span><span class="portrait-crack crack-one"></span><span class="portrait-crack crack-two"></span>`;
}

function heroPlaceholderMarkup() {
  return `<span class="portrait-hair"></span><span class="portrait-face"></span><span class="portrait-neck"></span><span class="hero-crack"></span>`;
}

function portraitDisplayState() {
  const waiting = contentWarningForScene(getScene(state?.sceneId), state)
    && contentWarningState?.sceneId !== state?.sceneId;
  return readingPortrait(state, Boolean(waiting));
}

function portraitPanel() {
  if (isCovered(state)) {
    return `<aside class="portrait-panel" aria-label="Portrait status">
      <span class="eyebrow">The portrait</span>
      <div class="portrait-frame covered-frame" data-stage="0">
        <span aria-hidden="true">✦</span> The portrait is still covered.
      </div>
    </aside>`;
  }
  const portrait = portraitDisplayState();
  const { stage, stageText, asset: portraitAsset } = portrait;
  const portraitVisual = portraitAsset
    ? `<img class="portrait-image" data-portrait-image="true" src="${escapeHtml(portraitAsset)}" alt="${escapeHtml(portraitDescription(stage))}" />`
    : portraitPlaceholderMarkup(stage);
  const caption = stage === 0 && state?.storyFacts?.chapterSixOutcome === "portrait-destroyed" && state?.sceneId === "c6-what-remains"
    ? "The portrait is young again. The painting remembers."
    : `${stageText}. The face remains yours. The painting remembers.`;
  return `<aside class="portrait-panel" aria-label="Portrait status">
    <div class="portrait-heading"><span class="eyebrow">The portrait</span><span class="portrait-stage">As it is now</span></div>
    <button class="portrait-trigger" type="button" data-action="examine-portrait" aria-haspopup="dialog" aria-label="Examine the current portrait: ${escapeHtml(stageText)}" aria-describedby="portrait-detail">
      <span class="portrait-frame stage-${stage}" data-stage="${stage}" data-renderer="${portraitAsset ? "image" : "placeholder"}">
        ${portraitVisual}
      </span>
    </button>
    <p class="portrait-caption">${caption}</p>
    <span id="portrait-detail" class="visually-hidden">${escapeHtml(portraitDescription(stage))}</span>
  </aside>`;
}

function statePanel() {
  return `<section class="state-panel" aria-labelledby="state-title"><div class="section-heading"><span class="eyebrow">What follows you</span><h2 id="state-title">Your state</h2></div>
    ${valueBar("Reputation", state.reputation, "How society may see you")}
    ${valueBar("Conscience", state.conscience, "How you face your choices")}
    ${valueBar("Portrait", state.portrait, "Pressure on the portrait (0 to 3)")}
    <button class="subtle-button" type="button" data-action="save">Save progress</button>
  </section>`;
}

function sceneVisualMarkup(scene) {
  const visual = scene.visual;
  if (!visual) return "";
  const chapterAssets = scene.chapterId === "chapter-2"
    ? STORY_DATA.assets?.chapterTwo
    : STORY_DATA.assets?.chapterThree;
  const location = visual.location ? chapterAssets?.locations?.[visual.location] : null;
  const character = visual.character ? chapterAssets?.characters?.[visual.character] : null;
  if (!location && !character) return "";
  const figures = [];
  if (location) {
    figures.push(`<figure class="scene-visual-frame scene-visual-frame-location" data-scene-visual-frame data-renderer="image"><img data-scene-image="true" src="${escapeHtml(location.src)}" alt="${escapeHtml(location.alt)}" loading="lazy" decoding="async" /></figure>`);
  }
  if (character) {
    figures.push(`<figure class="scene-visual-frame scene-visual-frame-character" data-scene-visual-frame data-renderer="image"><img data-scene-image="true" src="${escapeHtml(character.src)}" alt="${escapeHtml(character.alt)}" loading="lazy" decoding="async" /></figure>`);
  }
  const layout = location && character ? "scene-visual-composite" : location ? "scene-visual-location" : "scene-visual-character";
  const number = chapterForScene(scene).number;
  return `<div class="scene-visual ${layout}" role="group" aria-label="Chapter ${escapeHtml(number)} scene illustration">${figures.join("")}</div>`;
}

function chapterListMarkup(activeChapterId = state?.activeChapterId) {
  const chapters = STORY_DATA.chapters.map((chapter) => {
    const completed = state?.completedChapters?.[chapter.id] === true;
    const active = activeChapterId === chapter.id;
    const canStart = Boolean(state && canStartChapter(state, chapter.id));
    const status = completed
      ? "Completed"
      : active
        ? "In progress"
        : chapter.available === true
          ? canStart || (!state && chapter.id === "chapter-1") ? "Available" : "Locked"
          : "In preparation";
    return `<li class="${active ? "is-active" : ""}"><span>Chapter ${escapeHtml(chapter.number)}</span><strong>${escapeHtml(chapter.title)}</strong><small>${status}</small></li>`;
  }).join("");
  return `<section class="chapter-list" aria-labelledby="chapter-list-title"><p class="eyebrow">Story map</p><h2 id="chapter-list-title">Chapters</h2><ol>${chapters}</ol></section>`;
}

function homeScreen() {
  const chapter = getChapter(state?.activeChapterId) ?? STORY_DATA.chapters[0];
  const heroPortrait = portraitDisplayState();
  const { stage: heroStage, asset: heroAsset } = heroPortrait;
  const heroVisual = heroAsset
    ? `<img class="hero-portrait-image" data-portrait-image="true" src="${escapeHtml(heroAsset)}" alt="" />`
    : heroPlaceholderMarkup();
  const resume = state ? `<button class="button button-primary" type="button" data-action="resume">Continue the story <span aria-hidden="true">→</span></button>` : "";
  return `<section class="home-screen" aria-labelledby="home-title">
    <div class="hero-copy"><p class="eyebrow">An interactive reading adventure · B1 English</p><h1 id="home-title">The Portrait's<br /><em>Secret</em></h1><p class="hero-lead">Your face never changes.<br /><strong>Your portrait remembers everything.</strong></p><p class="hero-description">Step into Oscar Wilde's world of beauty, influence and hidden consequences. Read, decide, and discover what your choices leave behind.</p><div class="hero-actions">${resume}<button class="button ${state ? "button-secondary" : "button-primary"}" type="button" data-action="new-game">${state ? "Start a new story" : "Begin Chapter I"} <span aria-hidden="true">→</span></button></div></div>
    <div class="hero-art" aria-hidden="true"><div class="hero-orbit orbit-one"></div><div class="hero-orbit orbit-two"></div><div class="hero-portrait" data-stage="${heroStage}" data-renderer="${heroAsset ? "image" : "placeholder"}">${isCovered(state) ? '<span class="covered-mark">✦</span>' : heroVisual}</div><p>Chapter ${chapter.number}<br /><span>${chapter.title}</span></p></div>
    <div class="home-note"><span class="note-line"></span><span>Every choice changes the story's atmosphere.</span></div>
    ${chapterListMarkup()}
  </section>`;
}

function bookCoverScreen() {
  const progress = state
    ? `<div class="book-cover-progress" role="group" aria-label="Saved story options">
      <p class="eyebrow">A story is already in progress</p>
      <div class="book-cover-progress-actions">
        <button class="button button-secondary" type="button" data-action="resume">Continue the story <span aria-hidden="true">→</span></button>
        <button class="subtle-button" type="button" data-action="new-game">Start a new story</button>
      </div>
    </div>`
    : "";
  return `<section class="book-cover-screen" aria-labelledby="book-cover-title">
    <div class="book-cover-front">
      <div class="book-cover-ornament" aria-hidden="true">✦</div>
      <p class="eyebrow">A Dorian Gray adventure</p>
      <h1 id="book-cover-title">The Portrait's<br /><em>Secret</em></h1>
      <p class="book-cover-subtitle">Your beauty. Your choices. Your portrait.</p>
      <p class="book-cover-lead">One portrait. One impossible wish. Your choices.</p>
      <p class="book-cover-invitation">Step into Victorian London and become Dorian Gray.<br />What happens to the portrait — and to you — will depend<br class="book-cover-wide-break" /> on the decisions you make.</p>
      <button class="button button-primary book-cover-open" type="button" data-action="open-book">Open the book <span aria-hidden="true">→</span></button>
      ${progress}
    </div>
    <div class="book-cover-back">
      <p class="eyebrow">London, 1890.</p>
      <p>Young Dorian Gray has everything: beauty, youth and a promising future. Then an artist paints his portrait, and Dorian makes a wish that will change his life.</p>
      <p>In this interactive adaptation of Oscar Wilde's <em>The Picture of Dorian Gray</em>, you make Dorian's choices. Your decisions affect his behaviour, his relationships — and the portrait itself.</p>
      <p>How will your Dorian Gray story end?</p>
      <p class="book-cover-supporting-line">Interactive English reading · Choices matter · Multiple endings</p>
      <details lang="en">
        <summary><em>Credits &amp; AI Transparency</em></summary>
        <p>The Portrait's Secret is an independent, non-commercial educational adaptation of Oscar Wilde's The Picture of Dorian Gray (1891).</p>
        <p>Educational concept, adaptation and editorial supervision: Jana Müllerová – Janinka Studio.</p>
        <p>The illustrations were generated using ChatGPT. Voice recordings were generated using ElevenLabs.</p>
        <p>The interactive story includes alternative narrative paths that differ from Wilde's original novel.</p>
      </details>
      <details lang="cs">
        <summary><em>Autorství a využití umělé inteligence</em></summary>
        <p>The Portrait's Secret je nezávislá nekomerční výuková adaptace románu Oscara Wildea Obraz Doriana Graye (1891).</p>
        <p>Výuková koncepce, adaptace a redakční dohled: Jana Müllerová – Janinka Studio.</p>
        <p>Ilustrace byly vytvořeny prostřednictvím ChatGPT. Hlasové nahrávky vznikly prostřednictvím ElevenLabs.</p>
        <p>Interaktivní příběh obsahuje alternativní dějové cesty, které se odlišují od původního Wildeova románu.</p>
      </details>
    </div>
  </section>`;
}

function contentWarningBlock(warning) {
  const skipButton = warning.canSkip
    ? `<button class="button button-secondary" type="button" data-action="continue" data-warning-mode="skip">Read the shorter version</button>`
    : "";
  return `<section class="choice-block content-warning" aria-labelledby="content-warning-title"><p class="eyebrow">Content note</p><h2 id="content-warning-title">${escapeHtml(warning.title)}</h2><p>${escapeHtml(warning.message)}</p><div class="hero-actions"><button class="button button-primary" type="button" data-action="continue" data-warning-mode="continue">Continue reading</button>${skipButton}<button class="subtle-button" type="button" data-action="home" data-warning-mode="pause">Pause and return to title</button></div></section>`;
}

function gameScreen(scene) {
  const chapter = chapterForScene(scene);
  const isEnding = scene.kind === "ending";
  const warning = contentWarningForScene(scene, state);
  const warningPending = Boolean(warning && (contentWarningState === null || contentWarningState.sceneId !== state.sceneId));
  const storyContent = warningPending ? contentWarningBlock(warning) : `<div class="story-text">${sceneParagraphs(scene)}</div>`;
  const reflection = warningPending ? "" : `<div id="reading-activity-root"></div>`;
  const sceneActions = warningPending ? "" : `${scene.kind === "choice" ? choiceBlock(scene) : continueBlock(scene, isEnding)}${isEnding ? summaryBlock() : ""}`;
  const note = warningPending ? "" : `<p class="source-note"><span>Story note</span> ${escapeHtml(resolveStoryNote(scene, state))}</p>`;
  const shortcut = isCovered(state) || warningPending ? "" :
    '<button class="portrait-link subtle-button" type="button" data-action="examine-portrait" aria-haspopup="dialog">Examine the portrait</button>';
  return `<section class="game-layout" aria-labelledby="scene-title">
    <div class="story-column"><div class="story-meta"><span>${escapeHtml(scene.eyebrow)}</span><span>${escapeHtml(scene.location)}</span></div><h1 id="scene-title" tabindex="-1">${escapeHtml(scene.title)}</h1>${shortcut}${sceneVisualMarkup(scene)}${storyContent}${warningPending ? "" : comparisonPrompt()}${reflection}${sceneActions}${note}</div>
    <div class="side-column">${portraitPanel()}${statePanel()}</div>
  </section>`;
}

function handleWarningAction(warningAction) {
  if (!["continue", "skip", "pause"].includes(warningAction)) return;
  if (warningAction === "pause") {
    contentWarningState = null;
    window.location.hash = "#home";
    render();
    return;
  }
  contentWarningState = { sceneId: state.sceneId, skipSensitive: warningAction === "skip" };
  render({ scrollToScene: true });
}

function choiceBlock(scene) {
  return `<section class="choice-block" aria-labelledby="choice-prompt"><p class="decision-label">${escapeHtml(scene.decisionLabel)}</p><h2 id="choice-prompt">${escapeHtml(scene.prompt)}</h2><div class="choice-list">${scene.choices.map((choice, index) => `<button class="choice-card" type="button" data-choice-id="${choice.id}"><span class="choice-number">${String(index + 1).padStart(2, "0")}</span><span><strong>${escapeHtml(choice.label)}</strong><small>${escapeHtml(choice.description)}</small></span><span class="choice-arrow" aria-hidden="true">→</span></button>`).join("")}</div></section>`;
}

function continueBlock(scene, isEnding) {
  if (isEnding) return "";
  return `<div class="continue-row"><button class="button button-primary" type="button" data-action="continue">Continue <span aria-hidden="true">→</span></button></div>`;
}

function comparisonPrompt() {
  if (!["c2-the-morning-after","c5-after-the-door","c6-what-remains"].includes(state.sceneId)) return "";
  const lines = comparisonLines(state.sceneId, documentedHistory(state));
  if (!lines.length) return "";
  const shorter = contentWarningState?.sceneId === state.sceneId && contentWarningState.skipSensitive;
  const facts = state.storyFacts;
  const differs = lines.length === 3
    ? facts.sibylOutcome !== "dead-canonical" || facts.basilOutcome !== "dead-canonical" || facts.chapterSixOutcome !== "portrait-destroyed"
    : (state.activeChapterId === "chapter-2" ? facts.sibylOutcome : facts.basilOutcome) !== "dead-canonical";
  return `<section class="source-note"><h2>How this differs from Wilde’s novel</h2>
    ${shorter && differs ? "<p>This part of your story differs from Wilde’s novel.</p>" : ""}
    <p id="comparison-warning">This comparison mentions death. You can skip it.</p>
    <button class="button button-secondary" type="button" data-compare aria-describedby="comparison-warning" aria-controls="comparison-lines" aria-expanded="false">Show comparison</button>
    <div id="comparison-lines" aria-live="polite"></div></section>`;
}

app.addEventListener("click", event => {
  const button = event.target.closest("[data-compare]");
  if (!button || !app.contains(button)) return;
  const output = app.querySelector("#comparison-lines");
  const show = button.getAttribute("aria-expanded") !== "true";
  output.replaceChildren();
  if (show) for (const line of comparisonLines(state.sceneId, documentedHistory(state))) {
    const p = document.createElement("p");
    p.textContent = line;
    output.append(p);
  }
  button.setAttribute("aria-expanded", String(show));
  button.textContent = show ? "Hide comparison" : "Show comparison";
});

function summaryBlock() {
  // Older saves contain the original wording. Use the same choice ID for
  // today's summary without rewriting the reader's saved data.
  const reflections = state.choices.map((choice, index) => {
    const current = getScene(choice.sceneId)?.choices?.find(item => item.id === choice.choiceId);
    return `<li><span>${String(index + 1).padStart(2, "0")}</span>${escapeHtml(current?.reflection ?? choice.reflection)}</li>`;
  }).join("");
  const nextChapter = nextChapterAfter(state.activeChapterId);
  const nextButton = nextChapter && canStartChapterForUi(nextChapter.id)
    ? `<button class="button button-primary" type="button" data-action="next-chapter" data-chapter-id="${escapeHtml(nextChapter.id)}">Continue to Chapter ${escapeHtml(nextChapter.number)} <span aria-hidden="true">→</span></button>`
    : "";
  return `<section class="summary-block" aria-labelledby="summary-title"><p class="eyebrow">What you leave behind</p><h2 id="summary-title">Your decisions</h2><ol>${reflections || "<li>No decisions recorded yet.</li>"}</ol><div class="hero-actions">${nextButton}<button class="button button-secondary" type="button" data-action="home">Return to title</button></div></section>`;
}

function canStartChapterForUi(chapterId) {
  return Boolean(state && canStartChapter(state, chapterId));
}

function journalOpen() {
  return parseJournalHash(window.location.hash).open;
}

function updateJournalTools() {
  const readingStarted = Boolean(state);
  const viewingScene = Boolean(state && window.location.hash.startsWith("#scene/"));
  if (journalButton) journalButton.hidden = !readingStarted;
  if (quickNoteButton) quickNoteButton.hidden = !viewingScene;
}

function openJournalPage() {
  if (!canLeavePage()) return;
  if (!state) return;
  if (document.querySelector("dialog[open]")) {
    document.querySelectorAll("dialog[open]").forEach((dialog) => dialog.close());
  }
  journalReturn.hash = window.location.hash.startsWith("#scene/") ? window.location.hash : `#scene/${state.sceneId}`;
  journalReturn.scrollY = window.scrollY;
  journalReturn.focus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
  innerVoicePlayer.leaveScene();
  window.location.hash = "#journal";
}

function returnToReading() {
  const target = journalReturn.hash || (state ? `#scene/${state.sceneId}` : "#home");
  window.location.hash = target;
  window.requestAnimationFrame(() => {
    window.scrollTo(0, journalReturn.scrollY || 0);
    const focus = journalReturn.focus;
    if (focus && document.contains(focus)) focus.focus({ preventScroll: true });
    else focusTitle();
  });
}

const readersJournal = createReadersJournal({
  getState: () => state,
  getReading: () => {
    const scene = getScene(state?.sceneId);
    const warning = contentWarningForScene(scene, state);
    const decided = contentWarningState !== null && contentWarningState.sceneId === state?.sceneId;
    return {
      skipSensitive: decided && contentWarningState.skipSensitive === true,
      modeKnown: !warning || decided
    };
  },
  onReturn: returnToReading,
  announce: (text) => {
    const status = document.querySelector("#journal-status");
    if (status) status.textContent = text;
  },
  onSaved: () => {
    if (journalOpen()) render({ focusApp: false });
  },
  dialogs: {
    quick: document.querySelector("#quick-note-dialog"),
    quickLink: document.querySelector("#quick-link"),
    quickDetail: document.querySelector("#quick-link-detail"),
    quickText: document.querySelector("#quick-text"),
    quickStatus: document.querySelector("#quick-status"),
    quickContext: document.querySelector("#quick-context"),
    quickSave: document.querySelector("#quick-save"),
    quickCancel: document.querySelector("#quick-cancel"),
    quickCopy: document.querySelector("#quick-copy"),
    print: document.querySelector("#journal-print-dialog"),
    printOptions: document.querySelector("#print-options"),
    printPreview: document.querySelector("#print-preview"),
    printGo: document.querySelector("#print-go"),
    printCancel: document.querySelector("#print-cancel"),
    confirm: document.querySelector("#journal-confirm-dialog"),
    confirmYes: document.querySelector("#confirm-yes"),
    confirmNo: document.querySelector("#confirm-no")
  }
});
readersJournal.bindDialogs();

// Do not replace an editor while a write is unverified. A rejected
// hash navigation must leave both the old DOM and the old location intact.
let renderedHash = window.location.hash;
function canLeavePage() {
  if (!canLeaveReflections()) return false;
  const quick = document.querySelector("#quick-note-dialog[open]");
  if (quick) closeDialog(quick);
  return !quick?.open;
}

function render({ focusApp = true, scrollToScene = false, transition = false } = {}) {
  if (!canLeavePage()) {
    if (location.hash !== renderedHash) history.replaceState({}, "", location.pathname + location.search + renderedHash);
    return;
  }
  renderedHash = location.hash;
  const viewingScene = Boolean(state && window.location.hash.startsWith("#scene/"));
  if (!viewingScene || innerVoicePlayer.snapshot().sceneId && innerVoicePlayer.snapshot().sceneId !== state?.sceneId) {
    innerVoicePlayer.leaveScene();
  } else if (viewingScene) {
    innerVoicePlayer.ensureScene(state.sceneId);
  }
  closeGlossary();
  updateFooterChapter();
  updateJournalTools();
  if (transition) {
    app.classList.remove("view-fade");
    void app.offsetWidth;
    app.classList.add("view-fade");
  }
  if (window.location.hash === "") {
    app.innerHTML = bookCoverScreen();
    if (focusApp) focusTitle();
    return;
  }
  if (!state || window.location.hash === "#home") {
    app.innerHTML = homeScreen();
    if (focusApp) focusTitle();
    return;
  }
  if (journalOpen()) {
    const parsed = parseJournalHash(window.location.hash);
    readersJournal.renderPage(app, parsed.section);
    if (focusApp) focusTitle();
    return;
  }
  const scene = getScene(state.sceneId);
  if (!scene || !canEnterScene(state, state.sceneId)) {
    state = null;
    app.innerHTML = homeScreen();
    if (focusApp) focusTitle();
    return;
  }
  app.innerHTML = gameScreen(scene);
  for (const bar of app.querySelectorAll("[data-reading-width]")) {
    bar.style.width = Number(bar.dataset.readingWidth) + "%";
  }
  syncInnerVoiceUi(app, innerVoicePlayer.snapshot());
  const skipSensitive = contentWarningState !== null
    && contentWarningState.sceneId === state.sceneId
    && contentWarningState.skipSensitive === true;
  const warning = contentWarningForScene(scene, state);
  const warningPending = Boolean(warning && (contentWarningState === null || contentWarningState.sceneId !== state.sceneId));
  const activityRoot = app.querySelector("#reading-activity-root");
  const remountActivities = (notice) => mountReadingActivities(activityRoot, {
    state,
    skipSensitive,
    warningPending,
    notice: typeof notice === "string" ? notice : "",
    onChange: remountActivities
  });
  remountActivities();
  if (scrollToScene) {
    window.requestAnimationFrame(() => scrollToSceneStart(document));
  }
  if (focusApp || scrollToScene) focusTitle();
}

function focusTitle() {
  if (document.querySelector("dialog[open]")) return;
  const title = app.querySelector("h1");
  if (title) {
    title.tabIndex = -1;
    title.focus({ preventScroll: true });
  }
}

function renderSceneTransition(nextState, mode = "auto") {
  if (!canLeavePage()) return;
  const changed = nextState !== state;
  state = nextState;
  contentWarningState = null;
  if (portraitDialog.open) closeDialog(portraitDialog);
  if (teacherDialog.open) closeDialog(teacherDialog);
  const targetHash = `#scene/${state.sceneId}`;
  if (window.location.hash === "" || window.location.hash === "#home") {
    window.history.pushState({}, "", targetHash);
  } else if (window.location.hash !== targetHash) {
    window.history.replaceState({}, "", targetHash);
  }
  render({ focusApp: false, scrollToScene: true, transition: true });
  if (changed && mode !== "load") progress.save(state, mode);
}

function updateFooterChapter() {
  if (window.location.hash === "") {
    footerChapter.textContent = "The Portrait's Secret · A Dorian Gray adventure";
    return;
  }
  const chapter = getChapter(state?.activeChapterId) ?? STORY_DATA.chapters[0];
  footerChapter.textContent = `Chapter ${chapter.number} · ${chapter.title}`;
}

function showGlossary(term, source) {
  const expanded = source.getAttribute("aria-expanded") === "true";
  closeGlossary();
  if (expanded) return;
  const definition = STORY_DATA.glossary[term];
  if (!definition) return;
  const popover = document.createElement("span");
  popover.className = "glossary-popover";
  popover.id = "word-meaning";
  source.setAttribute("aria-expanded", "true");
  source.setAttribute("aria-describedby", popover.id);
  popover.innerHTML = `<strong>${escapeHtml(term)}</strong><span>${escapeHtml(definition)}</span>`;
  source.insertAdjacentElement("afterend", popover);
  document.querySelector("#reading-status").textContent = term + ". " + definition;
  popover.scrollIntoView({ block: "nearest" });
}

function closeGlossary() {
  const term = document.querySelector('.glossary-term[aria-expanded="true"]');
  term?.setAttribute("aria-expanded", "false");
  term?.removeAttribute("aria-describedby");
  document.querySelector(".glossary-popover")?.remove();
  document.querySelector("#reading-status").textContent = "";
}

document.addEventListener("keydown", event => {
  if (event.key === "Escape" && !document.querySelector("dialog[open]")) closeGlossary();
});

function teacherMarkup() {
  const activeChapter = getChapter(state?.activeChapterId) ?? STORY_DATA.chapters[0];
  const notes = activeChapter?.teacherNotes;
  if (!notes) {
    return `<p class="eyebrow">Teacher mode</p><h2 id="teacher-title">${escapeHtml(activeChapter?.title ?? "The story")}</h2><p class="modal-intro">Teacher materials for this chapter are not available yet. The chapter remains in preparation.</p>`;
  }
  const teacherText = teacherFacingText;
  const sceneList = notes.scenes?.length ? `<div><h3>Scene sequence</h3><ol>${notes.scenes.map((item) => `<li><strong>${escapeHtml(teacherText(item.title))}</strong><br /><span>${escapeHtml(teacherText(item.focus))}</span></li>`).join("")}</ol></div>` : "";
  const decisions = notes.decisions?.length ? `<div><h3>Decision map</h3><ul>${notes.decisions.map((item) => "<li>" + escapeHtml(teacherText(item)) + "</li>").join("")}</ul></div>` : "";
  const comprehension = notes.comprehension?.length ? `<div><h3>Comprehension</h3><ul>${notes.comprehension.filter((_, i) => {
    if (activeChapter.id === "chapter-3" && i === 2) return documentedHistory(state).has("c3-behind-the-screen");
    if (["chapter-5","chapter-6"].includes(activeChapter.id) && i === 7) return !!app.querySelector("[data-compare][aria-expanded=true]");
    return true;
  }).map((item) => "<li>" + escapeHtml(teacherText(item)) + "</li>").join("")}</ul></div>` : "";
  const distinction = notes.canonAndAlternatives ? `<p class="source-note"><span>Canon and alternatives</span> ${escapeHtml(teacherText(notes.canonAndAlternatives))}</p>` : "";
  const continuity = notes.continuity ? `<p class="source-note"><span>Continuity</span> ${escapeHtml(teacherText(notes.continuity))}</p>` : "";
  const warning = notes.contentWarning ? `<p class="source-note"><span>Content guidance</span> ${escapeHtml(teacherText(notes.contentWarning))}</p>` : "";
  return `<p class="eyebrow">Teacher mode · Chapter ${escapeHtml(activeChapter.number)}</p><h2 id="teacher-title">${escapeHtml(activeChapter.title)}</h2><p class="modal-intro">${escapeHtml(teacherText(notes.literaryBasis))}</p><div class="teacher-grid"><div><h3>Learning goals</h3><ul>${notes.goals.map((item) => "<li>" + escapeHtml(teacherText(item)) + "</li>").join("")}</ul></div><div><h3>Target vocabulary</h3><div class="tag-list">${notes.vocabulary.map((item) => "<span>" + escapeHtml(teacherText(item)) + "</span>").join("")}</div></div><div><h3>Discussion</h3><ul>${notes.discussion.map((item) => "<li>" + escapeHtml(teacherText(item)) + "</li>").join("")}</ul></div>${comprehension}${sceneList}${decisions}</div>${distinction}${continuity}${warning}<p class="source-note"><span>Adaptation note</span> ${escapeHtml(teacherText(notes.adaptation))}</p>`;
}

function openDialog(dialog) {
  dialogReturnFocus.set(dialog, document.activeElement);
  if (dialog === teacherDialog) {
    innerVoicePlayer.leaveScene();
    teacherContent.innerHTML = `<h2 id="teacher-title">Teacher mode</h2>
      <p>These notes include story spoilers.</p>
      <button type="button" class="button button-secondary" data-action="show-notes">Show teacher notes</button>
      <p><a class="button button-secondary" href="teachers-study.html" target="_blank" rel="noopener">The Teacher's Study</a></p>
      <p>Lesson preparation and classroom presentation open in a separate tab. This local space includes spoilers and has no sign-in.</p>`;
  }
  dialog.showModal();
  dialog.scrollTop = 0;
  document.body.classList.add("modal-open");
  window.requestAnimationFrame(() => {
    dialog.querySelector("button, input, [tabindex]:not([tabindex='-1'])")?.focus({ preventScroll: true });
  });
}

function closeDialog(dialog) {
  if (dialog?.id === "quick-note-dialog" && dialog.open && !readersJournal.canCloseQuick()) return;
  if (dialog?.open) dialog.close();
}

function restoreDialogFocus(dialog) {
  if (dialog.open) return; // A queued close event can belong to a previous opening.
  const returnFocus = dialogReturnFocus.get(dialog);
  dialogReturnFocus.delete(dialog);
  if (dialog === teacherDialog) teacherContent.replaceChildren();
  if (dialog === portraitDialog) portraitViewerStage.replaceChildren();
  if (!document.querySelector("#teacher-dialog[open], #portrait-dialog[open]")) {
    document.body.classList.remove("modal-open");
  }
  if (returnFocus instanceof HTMLElement && document.contains(returnFocus) && !document.querySelector("dialog[open]")) {
    returnFocus.focus({ preventScroll: true });
  }
}

function portraitViewerFallback() {
  const portrait = portraitViewerModel({ stage: portraitViewerState.stage });
  return `<div class="portrait-viewer-fallback" role="img" aria-label="A CSS placeholder portrait: ${escapeHtml(portrait.stageText)}">${portraitPlaceholderMarkup(portrait.stage)}</div>`;
}

function portraitViewerImage() {
  const portrait = portraitViewerModel({ stage: portraitViewerState.stage });
  const { stage, asset } = portrait;
  if (!asset || portraitViewerState.imageFailed) return portraitViewerFallback();
  return `<img class="portrait-viewer-image" data-portrait-viewer-image="true" src="${escapeHtml(asset)}" alt="${escapeHtml(portraitDescription(stage))}" />`;
}

function renderPortraitViewer() {
  const isFace = portraitViewerState.mode === "face";
  portraitViewerStage.className = `portrait-viewer-stage mode-${portraitViewerState.mode}`;
  portraitViewerStage.dataset.stage = String(portraitViewerState.stage);
  portraitViewerStage.innerHTML = `<div class="portrait-viewer-image-shell">${portraitViewerImage()}</div>`;
  portraitViewerCaption.textContent = isFace
    ? "A closer study of Dorian's eyes and mouth, using the same current portrait."
    : "The complete 4:5 portrait, held in its original proportions.";
  portraitViewerCaption.textContent += " " + portraitDescription(portraitViewerState.stage);
  document.querySelectorAll("[data-portrait-mode]").forEach((button) => {
    const selected = button.dataset.portraitMode === portraitViewerState.mode;
    button.classList.toggle("is-active", selected);
    button.setAttribute("aria-pressed", String(selected));
  });
}

function openPortraitViewer() {
  if (isCovered(state)) return;
  portraitViewerState.stage = portraitDisplayState().stage;
  portraitViewerState.mode = "full";
  portraitViewerState.imageFailed = false;
  renderPortraitViewer();
  openDialog(portraitDialog);
}

document.addEventListener("error", (event) => {
  const image = event.target;
  if (image instanceof HTMLImageElement && image.matches("[data-portrait-viewer-image]")) {
    portraitViewerState.imageFailed = true;
    renderPortraitViewer();
    return;
  }
  if (image instanceof HTMLImageElement && image.matches("[data-scene-image]")) {
    const frame = image.closest("[data-scene-visual-frame]");
    if (!frame) return;
    frame.dataset.renderer = "placeholder";
    frame.innerHTML = `<div class="scene-visual-fallback" role="img" aria-label="Illustration unavailable: ${escapeHtml(image.alt)}"></div>`;
    return;
  }
  if (!(image instanceof HTMLImageElement) || !image.matches("[data-portrait-image]")) return;
  const frame = image.closest(".portrait-frame, .hero-portrait");
  if (!frame) return;
  frame.dataset.renderer = "placeholder";
  frame.innerHTML = frame.classList.contains("portrait-frame")
    ? portraitPlaceholderMarkup(Number(frame.dataset.stage ?? 0))
    : heroPlaceholderMarkup();
}, true);

document.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.progress || (app.contains(button) && progress.blocked())) return;
  if (button.dataset.term) {
    showGlossary(button.dataset.term, button);
    return;
  }
  const choiceId = button.dataset.choiceId;
  if (choiceId) {
    const result = choose(state, state.sceneId, choiceId);
    if (result.ok) {
      renderSceneTransition(result.state);
    }
    return;
  }
  const warningMode = button.getAttribute("data-warning-mode");
  if (warningMode) {
    handleWarningAction(warningMode);
    return;
  }
  const action = button.dataset.action;
  if (action === "show-notes") {
    teacherContent.innerHTML = teacherMarkup();
    const title = teacherContent.querySelector("h2");
    title.tabIndex = -1;
    title.focus();
  } else if (action === "open-book") {
    renderSceneTransition(state ?? startNewGame());
  } else if (action === "examine-portrait") {
    openPortraitViewer();
  } else if (action === "new-game") {
    if (state && !window.confirm("Start a new story? This will delete your progress and all backups for this story in this browser.")) return;
    renderSceneTransition(startNewGame(), state ? "restart" : "auto");
  } else if (action === "resume") {
    renderSceneTransition(state);
  } else if (action === "continue") {
    const result = continueFromScene(state, state.sceneId);
    if (result.ok) {
      renderSceneTransition(result.state);
    }
  } else if (action === "next-chapter") {
    const result = continueToChapter(state, button.dataset.chapterId);
    if (result.ok) {
      renderSceneTransition(result.state);
    }
  } else if (action === "home") {
    if (!canLeavePage()) return;
    window.location.hash = "#home";
    render();
  } else if (action === "save") {
    progress.save(state, "manual");
  }
});

app.addEventListener("click", (event) => {
  const button = event.target.closest("[data-voice-action]");
  if (!button || !app.contains(button)) return;
  const widget = button.closest("[data-inner-voice]");
  const placement = state ? availableThought(state.sceneId, state) : null;
  if (!widget || !placement) return;
  const action = button.dataset.voiceAction;
  if (action === "toggle") {
    innerVoicePlayer.setPanelOpen(!innerVoicePlayer.snapshot().panelOpen);
    return;
  }
  innerVoicePlayer.setPanelOpen(true);
  if (action === "play") innerVoicePlayer.play(placement.thought, state.sceneId);
  if (action === "replay") innerVoicePlayer.replay(placement.thought, state.sceneId);
  if (action === "stop") innerVoicePlayer.stop();
  if (action === "text") innerVoicePlayer.setTextVisible(!innerVoicePlayer.snapshot().textVisible);
});

window.addEventListener("pagehide", () => innerVoicePlayer.leaveScene());

document.querySelector("#teacher-mode-button").addEventListener("click", () => openDialog(teacherDialog));
journalButton?.addEventListener("click", () => openJournalPage());
quickNoteButton?.addEventListener("click", () => {
  innerVoicePlayer.leaveScene();
  readersJournal.openQuick();
});
document.querySelectorAll("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => {
  const dialog = document.getElementById(button.dataset.closeDialog);
  closeDialog(dialog);
}));
document.querySelectorAll("[data-portrait-mode]").forEach((button) => button.addEventListener("click", () => {
  portraitViewerState.mode = button.dataset.portraitMode;
  renderPortraitViewer();
}));
document.querySelectorAll("dialog").forEach((dialog) => dialog.addEventListener("click", (event) => {
  if (event.target === dialog) closeDialog(dialog);
}));
document.querySelectorAll("dialog").forEach((dialog) => {
  dialog.addEventListener("close", () => restoreDialogFocus(dialog));
  dialog.addEventListener("keydown", (event) => {
    if (!dialog.open) return;
    if (event.key === "Escape") {
      event.preventDefault();
      closeDialog(dialog);
      return;
    }
    if (event.key !== "Tab") return;
    const focusable = [...dialog.querySelectorAll("button:enabled, input:enabled, select:enabled, textarea:enabled, summary, [href], [tabindex]:not([tabindex='-1'])")]
      .filter((element) => element instanceof HTMLElement && element.getClientRects().length && getComputedStyle(element).visibility === "visible");
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });
});
window.addEventListener("hashchange", () => {
  render();
});
window.addEventListener("pageshow", (event) => {
  if (event.persisted) render({ focusApp: false });
});
window.addEventListener("popstate", () => {
  render({ focusApp: false });
});

const progress = progressUI(app, initial, () => state, latest => {
  if (latest) {
    renderSceneTransition(latest, "load");
  } else {
    state = null;
    contentWarningState = null;
    window.history.replaceState({}, "", window.location.pathname + window.location.search);
    render();
  }
}, startNewGame, canLeavePage);

render({ focusApp: Boolean(location.hash) });
