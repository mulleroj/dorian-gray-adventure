import { classroomPrompt } from "./prompts.js";
import { FATE_LABELS } from "./labels.js";
import { catalog as source } from "./catalog.js";
import { availability as A } from "./availability.js";
import { createInnerVoicePlayer } from "../inner-voice.js";
import { lessonPack } from "./lessons.js";
import { method } from "./methodology.js";
import { lessonIO as IO } from "./lesson-io.js";
import { excerpts } from "./excerpts.js";
import { chapterGuide, rubric, lessonGuidance } from "./guide.js";
import { createLessonBuilder } from "./builder.js";
import { createContextForm } from "./context.js";
import { createBlockViews } from "./block-view.js";
import { createPresentation } from "./presentation.js";
import { createPrint } from "./print.js";

const app = document.getElementById("app");

const TYPE_LABELS = {
  opening: ["Úvodní otázka", "Opening question"],
  reading: ["Společná četba", "Shared reading"],
  vocabulary: ["Slovní zásoba", "Vocabulary"],
  comprehension: ["Porozumění", "Understanding"],
  interpretation: ["Interpretace", "Interpretation"],
  discussion: ["Diskuse", "Discussion"],
  reflection: ["Reflexe", "Reflection"],
  illustration: ["Ilustrace", "Picture"]
};
const STATUS_LABELS = {
  confirmed: ["dostupné", "available"],
  unknown: ["neznámé – zůstává skryté", "unknown – stays hidden"],
  unusable: ["zatím nepřečtené", "not read yet"],
  incompatible: ["není společné celé třídě", "not shared by the whole class"]
};
const PORTRAIT_NAMES = ["Nedotčený povrch", "Znepokojivý detail", "Namalované varování", "Hlubší viditelná změna", "Ustálené poškození", "Spatřené poškození", "Závěrečný důkaz"];
const PORTRAIT_NAMES_EN = ["Untouched surface", "A troubling detail", "The painted warning", "A deeper visible change", "The established damage", "The witnessed damage", "The final evidence"];
const PRINT_LABELS = { teacher: ["Učitelský tisk", "Teacher print"], student: ["Žákovský tisk", "Student print"], discussion: ["Diskusní list", "Discussion sheet"], assessment: ["Hodnocení", "Assessment"] };
const SAFE_ALTERNATIVE = "Read the passage again. What can you say from this text alone? Use one sentence. You may answer in English, Czech, or both.";

const state = {
  view: ["#cover", "#presentation"].includes(location.hash) ? "cover" : "prep",
  portrait: false,
  lang: "cs",
  level: "B1",
  chapterId: "chapter-1",
  lessonId: "lesson-chapter-1-45",
  context: A.emptyContext(),
  contextDraft: null,
  contextErrors: [],
  contextWarnings: [],
  draft: null,
  draftDirty: false,
  importPreview: null,
  importErrors: [],
  presentation: null,
  useDraft: false,
  draftApproved: false,
  excerptId: null,
  cover: null,
  reveal: false,
  selectedThought: null,
  printKind: "student",
  notice: ""
};

function t(cs, en) { return state.lang === "cs" ? cs : en; }
function pair(value) { return value ? t(value[0], value[1]) : ""; }
function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}
function chapter(id) { return source.chapters.find((item) => item.id === (id || state.chapterId)); }
function lesson(id) { return lessonPack.lessons.find((item) => item.id === (id || state.lessonId)); }
function activity(id) { return A.activity(id); }
function stopAudio() { player.leaveScene(); }
const player = createInnerVoicePlayer({ onChange({ status }) {
  const output = app.querySelector("#audio-status");
  if (output) output.textContent = ({
    loading: "Loading…", playing: "Playing", ended: "Finished", stopped: "Stopped",
    error: "Playback unavailable. You can still read the words."
  })[status] || "";
} });
function glossary(term) {
  return Object.prototype.hasOwnProperty.call(source.glossary, term) ? source.glossary[term] : null;
}
function promptFor(item, hasPrior, level = state.useDraft && state.draft ? state.draft.level : state.level) {
  return classroomPrompt(item, level, hasPrior);
}

function setView(view) {
  if (state.draftDirty && state.view === "builder" && !["builder", "print", "present-setup"].includes(view)) {
    if (!window.confirm(t("Neexportovaná příprava se může ztratit. Pokračovat?", "The unexported lesson may be lost. Continue?"))) return;
  }
  if (state.view === "presentation" && view !== "presentation" && view !== "cover") {
    state.cover = { next: view };
    state.view = "cover";
    stopAudio();
    render();
    return;
  }
  stopAudio();
  state.reveal = false;
  state.selectedThought = null;
  state.view = view;
  if (view !== "presentation") history.replaceState({ view }, "", "#" + view);
  render();
}

function nav() {
  const items = [
    ["prep", t("Příprava", "Preparation")],
    ["chapters", t("Kapitoly", "Chapters")],
    ["lessons", t("Vzorové hodiny", "Ready lessons")],
    ["builder", t("Vlastní hodina", "Build a lesson")],
    ["resources", t("Materiály", "Resources")],
    ["assessment", t("Hodnocení", "Assessment")],
    ["context", t("Kontext třídy", "Class context")],
    ["print", t("Tisk", "Print")]
  ];
  return `<nav class="study-nav no-print" aria-label="${t("Příprava", "Preparation")}">${items.map(([id, label]) => `<button type="button" data-view="${id}">${esc(label)}</button>`).join("")}<a href="index.html">${t("Otevřít knihu", "Open book")}</a></nav>`;
}

function shell(title, body) {
  return `<div class="shell"><header class="study-head"><div><p class="muted">The Teacher's Study</p><h1>${esc(title)}</h1></div><div class="row no-print"><button type="button" data-lang="cs" lang="cs">Čeština</button><button type="button" data-lang="en" lang="en">English</button><button type="button" data-level="A2">A2</button><button type="button" data-level="B1">B1</button><button type="button" data-level="B2">B2</button></div></header><div class="ornament"></div><div class="grid">${nav()}<main id="content" tabindex="-1">${body}</main></div></div>`;
}
function prep() {
  return shell("Teacher Preparation", `<p>${t("Pracovna obsahuje i zakončení knihy. Otevírá se bez přihlášení. Nejprve si vyberte hodinu a potvrďte, co četla celá třída. Pro první setkání stačí potvrdit samotnou ukázku.", "Preparation includes the endings. There is no sign-in. Select a lesson and confirm what everyone has read. For a first encounter, confirm just the passage.")}</p><div class="cards"><article class="card"><h2>${t("Průvodce kapitolami", "Chapter guide")}</h2><button type="button" data-view="chapters">${t("Otevřít", "Open")}</button></article><article class="card"><h2>${t("Vzorové hodiny", "Ready lessons")}</h2><button type="button" data-view="lessons">${t("Otevřít", "Open")}</button></article><article class="card"><h2>${t("Vlastní hodina", "Own lesson")}</h2><button type="button" data-view="builder">${t("Otevřít", "Open")}</button></article></div>
    <details class="panel" id="teacher-guide">
      <summary>${t("Příručka pro učitele", "Teacher guide")}</summary>
      <h2>${t("Před hodinou", "Before class")}</h2>
      <p>${t("Otevřete webový odkaz. Každý čtenář potřebuje vlastní profil prohlížeče a stále stejnou adresu. Pracovna je dostupná každému s přístupem k webu a prozrazuje konce. Promítejte pouze žákovskou projekci.", "Use the web link. Each reader needs a separate browser profile and the same address each time. Anyone with site access can open this study and see endings. Share only the student presentation.")}</p>
      <p>${t("Vyberte jednu z 24 hodin po četbě nebo jednu ze šesti samostatných ukázek na 45 minut. Potvrďte jen společné scény. Po obnovení znovu zkontrolujte seznam i režim citlivých pasáží. Respektujte zkrácenou četbu.", "Choose one of 24 lessons after reading or one of six stand-alone 45-minute passages. Confirm only shared scenes. After reloading, review the list and sensitive reading mode again. Respect shorter readings.")}</p>
      <h2>${t("Při práci", "During class")}</h2>
      <p>${t("Na A2 ukažte výraz, na B1 podpořte výklad větou a na B2 porovnejte dvě vysvětlení. U portrétu nejdřív popište detail a spojte jej s citací. Teprve pak odkryjte popis. Bez obrázku použijte slova z ukázky. Hodnoťte práci s důkazy odděleně od jazyka. Volbu konce neznámkujte.", "At A2 point to a phrase, at B1 support a reading with a sentence and at B2 compare two explanations. Describe a portrait detail and connect it to a quotation before revealing the description. Without a picture, use words from the passage. Assess evidence separately from language. Do not grade the choice of ending.")}</p>
      ${rubric()}
      <h2>${t("Na závěr", "After class")}</h2>
      <p>${t("Rozdejte jen žákovský list. Vlastní přípravu uložte do souboru, při načítání ověřte náhled. Vymažte kontext třídy. Deník nepromítejte. Při chybě zápisu nejprve stáhněte vlastní koncept a zkontrolujte jej. Soukromý export může zahrnovat více četeb a do knihy jej nelze načíst. Výmaz všech textů zasáhne celý profil, stažené soubory ponechá.", "Hand out only the student sheet. Save your lesson to a file and review the preview before importing it. Clear the class context. Keep journals off screen. If a save fails, download and check your draft first. A private export may contain multiple readings and cannot be imported into the book. Deleting all texts affects the entire profile and leaves downloaded files in place.")}</p>
    </details>
    <section class="panel"><h2>Classroom Presentation</h2>
      <p>${t("Než zapnete projektor, ověřte si výběr. Klávesou Esc projekci zakryjete, šipkami přejdete na další nebo předchozí blok.", "Check the selection before switching on the projector. Escape covers the screen. Use the arrow keys to move between blocks.")}</p>
      <button type="button" data-view="context">${t("Nastavit kontext třídy", "Set class context")}</button>
      <button type="button" data-view="present-setup">${t("Připravit projekci", "Prepare presentation")}</button>
    </section>
    <p>${t("Odpověď může dobrovolně sdílet pouze žák ve své knize volbou Share saved reflection. Deník zůstává soukromý.", "Students may choose Share saved reflection in their own books. Journal notes remain private.")}</p>`);
}

function chapters() {
  return shell(t("Šest kapitol", "Six chapters"), `<div class="cards">${source.chapters.map((item) => `<article class="card"><h2>${esc(item.number)} · ${esc(item.title)}</h2><p>${esc(item.subtitle)}</p><button type="button" data-chapter="${item.id}">${t("Otevřít kapitolu", "Open chapter")}</button></article>`).join("")}</div>`);
}
function chapterView() {
  const item = chapter();
  return shell(item.number + " · " + item.title, chapterGuide(item, state.level, state.lang, esc));
}

function lessonsView() {
  return shell(t("Vzorové hodiny", "Ready lessons"), `<div class="cards">${source.chapters.map((item) => {
    const rows = lessonPack.lessons.filter((lessonItem) => lessonItem.chapterId === item.id);
    return `<article class="card"><h2>${esc(item.number)} · ${esc(rows[0].theme)}</h2>${rows.map((lessonItem) => `<p><button type="button" data-lesson="${lessonItem.id}">${lessonItem.kind === "no-previous-reading" ? t("Bez předchozí četby", "No previous reading") : lessonItem.minutes + " min"}</button></p>`).join("")}</article>`;
  }).join("")}</div>`);
}

function statusText(status) {
  return pair(STATUS_LABELS[status] || STATUS_LABELS.unknown);
}

function lessonView() {
  const item = lesson();
  const total = item.blocks.reduce((sum, block) => sum + block.minutes, 0);
  const excerpt = excerpts.preview(item);
  const contextNote = state.context.complete
    ? t("Dostupnost je posouzena podle potvrzeného kontextu třídy.", "Availability is judged from the confirmed class context.")
    : t("Kontext třídy není potvrzený, proto je dostupnost zatím neznámá.", "The class context is not confirmed, so availability is still unknown.");
  return shell(item.theme + " · " + item.minutes + " min", `
    <p>${esc(state.lang === "cs" ? item.goalCs : item.goalEn)}</p>
    ${portraitOption(item)}
    <p>${esc(state.lang === "cs" ? item.warningCs : item.warningEn)}</p>
    ${item.noDeviceCs ? `<p>${esc(state.lang === "cs" ? item.noDeviceCs : item.noDeviceEn)}</p>` : ""}
    <p>${t("Součet", "Total")}: ${total} min. ${t("Úroveň mění oporu, ne cíl.", "The level changes support, not the aim.")} ${esc(state.level)}</p>
    ${excerpt ? `<article class="card"><h2>${t("Samostatná ukázka", "Standalone passage")}</h2>
    <blockquote lang="en">${esc(excerpt)}</blockquote>
    <p>${t("Souhlas platí jen pro tuto ukázku a otázky. Stav četby třídy se nemění.", "This choice covers only this passage and its questions. Class progress stays separate.")}</p>
    <button id="confirm-excerpt" type="button">${t("Potvrdit ukázku a připravit projekci", "Confirm passage and prepare presentation")}</button></article>` : `<p>${esc(contextNote)}</p>`}
    <ol>${item.blocks.map((block) => {
      const view = excerpt ? excerpts.views(item, state.level).find((v) => v.block.id === block.id) : blockView(block, state.context, { teacher: true });
      return `<li><strong>${block.minutes} min · ${esc(pair(TYPE_LABELS[block.type] || ["Hodina", "Lesson"]))}</strong> · ${esc(statusText(view.status))}${view.usedAlternative ? " · " + t("použije se náhrada", "the alternative will be used") : ""}<br>${t("Žák", "Student")}: ${esc(view.status === "confirmed" ? view.studentLine : (block.activityId ? promptFor(activity(block.activityId), false) : block.student))}<br>${t("Učitel", "Teacher")}: ${esc(state.lang === "cs" ? block.methodCs : block.methodEn)}${block.alternative ? `<br>${t("Náhradní blok", "Alternative")} · ${block.alternative.minutes} min · ${esc(block.alternative.student)}` : ""}</li>`;
    }).join("")}</ol>
    <div class="row"><button type="button" data-copy="${item.id}">${t("Vytvořit kopii", "Make a copy")}</button>${excerpt ? "" : `<button type="button" data-view="present-setup">${t("Připravit projekci", "Prepare presentation")}</button>`}</div>
    ${excerpt ? `<p>${t("Upravená kopie už vyžaduje potvrzené scény. Samostatnou ukázku lze spustit jen z předlohy.", "Edited copies require confirmed scenes. Only the original supports the standalone passage.")}</p>` : ""}
    ${lessonGuidance(item, state.level, state.lang, esc)}
  `);
}

const editor = createLessonBuilder({
  app, state, source, A, IO, TYPE_LABELS, t, esc, pair, statusText, shell, setView, render, chapter, lesson, promptFor
});
const builder = editor.view;

function resources() {
  return shell(t("Mezipředmětové scénáře", "Cross-curricular scenarios"), method.scenarios.map((item) => `<article class="card"><h2>${esc(state.lang === "cs" ? item.titleCs : item.titleEn)}</h2><p>${esc(state.lang === "cs" ? item.textCs : item.textEn)}</p><p>${esc(item.quote)}</p></article>`).join(""));
}

function assessment() {
  const pack = method.assessment;
  return shell(t("Formativní hodnocení", "Formative assessment"), `<p>${t("Žádné známky, žádné hodnocení charakteru, žádný sběr výsledků žáků.", "No grades, no judgement of character, no collection of student results.")}</p><ul>${(state.lang === "cs" ? pack.cs : pack.en).map((line) => `<li>${esc(line)}</li>`).join("")}</ul><p>${(state.lang === "cs" ? pack.levels.cs : pack.levels.en).join(" · ")}</p>${rubric()}`);
}
function presentSetup() {
  const item = editor.activeLesson();
  if (!item) return shell(t("Zkontrolujte přípravu", "Review the lesson"), t("Ve vlastní hodině ověřte bloky a součet minut.", "Check the blocks and total in your draft."));
  if (item.kind === "no-previous-reading" && !state.useDraft && !excerptAllowed(item)) return lessonView();
  const ready = resolvedViews(item).reduce((total, view) => total + view.block.minutes, 0);
  return shell(t("Příprava projekce", "Presentation setup"), `<p>${t("Zkontrolujte výběr a dostupné minuty.", "Check the selection and available minutes.")}</p><p>${esc(item.theme || item.chapterId)} · ${ready} / ${item.minutes} min</p>
  ${ready !== item.minutes ? `<p role="alert">${t("Chybí potvrzení společné četby nebo některý blok. Zkontrolujte kontext a přípravu.", "Check class progress and any unavailable blocks.")}</p><button type="button" data-view="context">${t("Ověřit kontext","Review context")}</button>` : ""}
  ${editor.approval()}
  <button type="button" id="start-presentation" ${state.useDraft && !state.draftApproved && state.context.complete ? "disabled" : ""}>${t("Zahájit projekci", "Start presentation")}</button>`);
}
function render() {
  const current = state.view;
  const map = {
    prep, chapters, chapter: chapterView,
    lessons: lessonsView, lesson: lessonView, builder, resources, assessment, context: contextView,
    "present-setup": presentSetup, presentation, cover, print: printView
  };
  const focus = document.activeElement;
  const sameView = app.dataset.viewName === current;
  const attr = focus && Array.from(focus.attributes).find(a => a.name.startsWith("data-") || a.name === "id");
  document.documentElement.lang = current === "presentation" ? "en" : state.lang;
  document.querySelector(".skip").textContent = document.documentElement.lang === "en" ? "Skip to content" : "Přejít k obsahu";
  app.dataset.viewName = current;
  app.innerHTML = (map[current] || prep)();
  app.querySelectorAll("nav [data-view]").forEach(b => {
    if (b.dataset.view === current) b.setAttribute("aria-current", "page");
  });
  const control = { level: state.level, lang: state.lang, print: state.printKind };
  for (const [k,v] of Object.entries(control)) app.querySelectorAll(`[data-${k}]`).forEach(b => b.setAttribute("aria-pressed", String(b.dataset[k] === v)));
  const target = sameView && attr && app.querySelector(`[${attr.name}="${CSS.escape(attr.value)}"]`);
  const title = app.querySelector("h1");
  if (title) title.tabIndex = -1;
  if (target && !target.disabled) target.focus({preventScroll: true});
  else if (title) title.focus({preventScroll: true});
  if (!sameView || current === "presentation") window.scrollTo(0,0);
  bind();
}
function bind() {
  app.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => {
    if (button.dataset.view === "cover-exit") { hideScreen(); return; }
    if (state.view === "builder" && button.dataset.view === "print") {
      editor.activate("print");
      return;
    }
    setView(button.dataset.view);
  }));
  app.querySelectorAll("[data-lang]").forEach((button) => button.addEventListener("click", () => { state.lang = button.dataset.lang; render(); }));
  app.querySelectorAll("[data-level]").forEach((button) => button.addEventListener("click", () => { state.level = button.dataset.level; render(); }));
  app.querySelectorAll("[data-chapter]").forEach((button) => button.addEventListener("click", () => { state.chapterId = button.dataset.chapter; setView("chapter"); }));
  app.querySelectorAll("[data-lesson]").forEach((button) => button.addEventListener("click", () => { state.useDraft = false; state.excerptId = null; state.lessonId = button.dataset.lesson; state.portrait = /^lesson-chapter-[346]-45$/.test(state.lessonId); state.printKind = "student"; setView("lesson"); }));
  editor.bind();
  bindContext();
  bindPresentation();
  app.querySelector("#portrait-option")?.addEventListener("change", event => {
    state.portrait = event.target.checked;
    render();
  });
  app.querySelector("#confirm-excerpt")?.addEventListener("click", () => {
    const current = lesson();
    if (!excerpts.preview(current)) return;
    state.excerptId = current.id;
    state.useDraft = false;
    state.printKind = "student";
    setView("present-setup");
  });
  app.querySelectorAll("[data-print]").forEach((button) => button.addEventListener("click", () => { state.printKind = button.dataset.print; render(); }));
  app.querySelector("#do-print")?.addEventListener("click", () => window.print());
}
document.querySelector(".skip").addEventListener("click", event => {
  event.preventDefault();
  app.querySelector("main")?.focus();
});
window.addEventListener("beforeunload", (event) => {
  if (state.draftDirty) { event.preventDefault(); event.returnValue = ""; }
});

const { contextView, bindContext } = createContextForm({app, state, source, A, t, esc, pair, shell, render, FATE_LABELS, PORTRAIT_NAMES, PORTRAIT_NAMES_EN});
const { presentationLesson, excerptAllowed, resolvedViews, blockView, visibleBlocks, portraitOption } =
  createBlockViews({ state, source, A, editor, t, esc, activity, glossary, promptFor, TYPE_LABELS, SAFE_ALTERNATIVE });
const { presentation, cover, bindPresentation, hideScreen } =
  createPresentation({ app, state, player, stopAudio, render, t, esc, setView, A, presentationLesson, excerptAllowed, resolvedViews, visibleBlocks });
const { printView } = createPrint({ state, editor, source, A, t, esc, pair, shell, activity, promptFor, resolvedViews, blockView, excerptAllowed, TYPE_LABELS, PRINT_LABELS });
render();
