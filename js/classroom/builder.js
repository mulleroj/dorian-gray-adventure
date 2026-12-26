import { excerpts } from "./excerpts.js";

export function createLessonBuilder({ app, state, source, A, IO, TYPE_LABELS, t, esc, pair, statusText, shell, setView, render, chapter, lesson, promptFor }) {
  const prompts = {
    opening: "What do you notice first?",
    comprehension: "What happens in this passage? Find one sentence that shows it.",
    interpretation: "What can you infer from this passage? Support your view with a sentence.",
    discussion: "Which interpretation is better supported by the words on the page?",
    reflection: "Which detail changed your reading? Explain why."
  };
  let request = 0;

  function blankDraft() {
    return { schemaVersion: 1, kind: "custom", chapterId: state.chapterId, level: state.level, minutes: 45, blocks: [] };
  }

  function newBlock(type, minutes = 5) {
    const block = { id: "block-" + crypto.randomUUID(), type, minutes };
    if (prompts[type]) block.student = prompts[type];
    if (["reading", "vocabulary", "comprehension", "interpretation"].includes(type)) {
      block.sceneId = chapter(state.draft.chapterId).firstScene;
    }
    if (type === "illustration") block.illustrationId = source.illustrations.find((item) => item.kind === "portrait" && item.stage === 0).id;
    return block;
  }

  function resetApproval() {
    request++;
    state.importPreview = null;
    state.importErrors = [];
    state.draftDirty = true;
    // Editing changes the active lesson, even when printing through another view.
    state.useDraft = true;
    state.portrait = false;
    state.excerptId = null;
    state.printKind = "student";
    state.draftApproved = false;
  }

  function update(focus) {
    resetApproval();
    render();
    if (focus) app.querySelector(focus)?.focus();
  }

  function allowReplacement() {
    return !(state.draftDirty || state.draft?.blocks.length) ||
      window.confirm(t("Potvrzením se nahradí současná příprava. Pokračovat?", "Confirming replaces the current draft. Continue?"));
  }

  function copy(id) {
    if (!allowReplacement()) return;
    const template = lesson(id);
    const { id: sourceLessonId, immutable, levels, ...item } = structuredClone(template);
    const standalone = excerpts.views(template, state.level);
    for (const [index, section] of standalone.entries()) {
      // A file can never inherit a standalone passage approval.
      const block = item.blocks[index];
      block.student = section.heading;
    }
    for (const block of item.blocks) {
      delete block.requires;
      if (block.alternative) delete block.alternative.requires;
    }
    state.draft = { ...item, schemaVersion: 1, kind: "custom", sourceLessonId, level: state.level };
    resetApproval();
    setView("builder");
  }

  function activeLesson() {
    if (!state.useDraft) return lesson();
    const check = IO.validateLesson(state.draft);
    if (!check.ok) return null;
    return { ...check.lesson, theme: check.lesson.theme || chapter(check.lesson.chapterId).title };
  }

  function validate() {
    const check = IO.validateLesson(state.draft);
    if (check.ok) return check.lesson;
    state.importErrors = check.errors;
    render();
    app.querySelector("#lesson-errors")?.focus();
    return null;
  }

  function activate(view) {
    if (!validate()) return;
    if (!window.confirm(t("Zkontrolovali jste i vlastní a importované texty pro tuto třídu? Potvrďte jejich použití.", "Have you checked your own and imported text for this class? Confirm its use."))) return;
    state.portrait = false;
    state.useDraft = true;
    state.draftApproved = state.context.complete;
    state.excerptId = null;

    state.level = state.draft.level;
    if (view === "print") state.printKind = "student";
    setView(view);
  }

  function options(values, selected, label = (id) => id) {
    return values.map((value) => `<option value="${esc(value)}" ${selected === value ? "selected" : ""}>${esc(label(value))}</option>`).join("");
  }

  function typeLabel(type) {
    return pair(TYPE_LABELS[type]);
  }

  function overview(item) {
    return `<h2>${esc(item.theme || chapter(item.chapterId).title)}</h2>
      <p>${esc(chapter(item.chapterId).number)} · ${item.minutes} min · ${item.level}</p>
      <ol>${item.blocks.map((block) => `<li>${esc(typeLabel(block.type))} · ${block.minutes} min
        ${esc(block.student || "")} ${esc(block.sceneId ? A.scene(block.sceneId).title : "")}
        ${block.alternative ? `<br>${t("Náhrada", "Alternative")} · ${esc(block.alternative.student || typeLabel(block.alternative.type))}` : ""}
      </li>`).join("")}</ol>`;
  }

  function renderBlock(block, index, scenes) {
    const status = state.context.complete ? A.blockStatus(block, state.context) : "unknown";
    const fields = block.type === "illustration"
      ? `<label>${t("Ilustrace", "Picture")} <select data-picture="${index}">${options(source.illustrations.map((image) => image.id), block.illustrationId, (id) => A.illustration(id).alt)}</select></label>`
      : `<label>${t("Scéna", "Scene")} <select data-block-scene="${index}" ${block.activityId ? "disabled" : ""}>
          ${["opening", "discussion", "reflection"].includes(block.type) ? '<option value="">—</option>' : ""}
          ${options(scenes, block.sceneId, (id) => A.scene(id).title)}
        </select></label>`;
    return `<li><fieldset>
      <legend>${esc(typeLabel(block.type))} · ${block.minutes} min · ${esc(statusText(status))}</legend>
      ${fields}
      <label>${t("Minuty", "Minutes")} <input type="number" min="1" max="90" value="${block.minutes}" data-duration="${index}"></label>
      <button type="button" data-longer="${index}">+1</button>
      ${block.activityId ? `<p lang="en">${esc(promptFor(A.activity(block.activityId), false, state.draft.level))}</p>` : ""}
      ${prompts[block.type] && !block.activityId ? `<p><label>${t("Zadání v angličtině", "Task in English")} <textarea lang="en" maxlength="${IO.LIMITS.text}" data-student="${index}">${esc(block.student)}</textarea></label></p>` : ""}
      ${block.alternative ? `<p>${t("Náhrada", "Alternative")} · ${block.alternative.minutes} min · ${esc(block.alternative.student || typeLabel(block.alternative.type))}</p>` : ""}
      <label>${t("Nahradit blok", "Replace block")} <select data-replace="${index}">${options(IO.TYPES, block.type, typeLabel)}</select></label>
      <button type="button" data-apply="${index}">${t("Nahradit", "Replace")}</button>
      <div class="row"><button type="button" data-move="${index}" data-dir="-1" ${index === 0 ? "disabled" : ""}>${t("Nahoru", "Up")}</button>
        <button type="button" data-move="${index}" data-dir="1" ${index === state.draft.blocks.length - 1 ? "disabled" : ""}>${t("Dolů", "Down")}</button>
        <button type="button" data-remove="${index}">${t("Odstranit", "Remove")}</button></div>
    </fieldset></li>`;
  }

  function approval() {
    if (!state.useDraft || state.draftApproved || !state.context.complete || !activeLesson()) return "";
    return `<article class="card">
      <h2>${t("Nový kontext třídy", "New class context")}</h2>
      <p>${t("Zkontrolujte všechny vlastní texty pro novou třídu. Dokud je nepotvrdíte, žákovský výstup zůstává uzamčený.", "Review your own text for this class. Student output stays locked until you confirm.")}</p>
      ${overview(state.draft)}
      <button id="approve-draft" type="button">${t("Potvrzuji zadání pro tuto třídu", "Approve these tasks for this class")}</button>
    </article>`;
  }

  function view() {
    if (!state.draft) state.draft = blankDraft();
    const draft = state.draft;
    const total = draft.blocks.reduce((sum, block) => sum + block.minutes, 0);
    const scenes = source.sceneOrder.filter((id) => source.scenes[id].chapterId === draft.chapterId);
    return shell(t("Vlastní hodina", "Build your own lesson"), `
      <p>${t("Přípravu uložte do souboru před zavřením stránky.", "Save your lesson to a file before closing this page.")}</p>
      <div class="row">
        <label>${t("Kapitola", "Chapter")} <select data-draft="chapterId">${options(source.chapters.map((item) => item.id), draft.chapterId, (id) => chapter(id).number)}</select></label>
        <label>${t("Čas", "Time")} <select data-draft="minutes">${options([15, 30, 45, 90], draft.minutes)}</select></label>
        <label>${t("Úroveň", "Level")} <select data-draft="level">${options(["A2", "B1", "B2"], draft.level)}</select></label>
        <button type="button" id="new-draft">${t("Nová příprava", "New lesson")}</button>
      </div>
      <label>${t("Název pro třídu (anglicky)", "Title for the class (English)")} <input lang="en" data-theme maxlength="${IO.LIMITS.method}" value="${esc(draft.theme || "")}"></label>
      <p role="status">${t("Součet bloků", "Block total")} · ${total} / ${draft.minutes} min. ${total !== draft.minutes ? t("Čas nesouhlasí.", "The time does not match.") : t("Čas souhlasí.", "The time matches.")}</p>
      <ol>${draft.blocks.map((block, index) => renderBlock(block, index, scenes)).join("")}</ol>
      <div class="row">${IO.TYPES.map((type) => `<button type="button" data-add="${type}" ${draft.blocks.length >= IO.LIMITS.blocks ? "disabled" : ""}>${t("Přidat", "Add")} · ${esc(typeLabel(type))}</button>`).join("")}</div>
      <div class="row">
        <button type="button" id="export-lesson">${t("Exportovat soubor", "Export file")}</button>
        <button type="button" id="present-draft">${t("Připravit projekci této přípravy", "Prepare this draft for presentation")}</button>
        <button type="button" id="print-draft">${t("Tisk této přípravy", "Print this draft")}</button>
      </div>
      <label>${t("Import souboru", "Import file")} <input id="import-lesson" type="file" accept="application/json,.json"></label>
      ${state.importErrors.length ? `<ul id="lesson-errors" role="alert" tabindex="-1">${state.importErrors.map((item) => `<li>${esc(t(item.cs, item.en))}</li>`).join("")}</ul>` : ""}
      ${state.importPreview ? `<div class="panel" id="lesson-preview" tabindex="-1"><h2>${t("Náhled importu", "Import preview")}</h2>${overview(state.importPreview)}
        <p>${t("Potvrzením se nahradí současná příprava.", "Confirming replaces the current draft.")}</p>
        <button type="button" id="confirm-import">${t("Potvrdit import", "Confirm import")}</button>
        <button type="button" id="cancel-import">${t("Zrušit import", "Cancel import")}</button></div>` : ""}
    `);
  }

  async function readFile(event) {
    const file = event.target.files[0];
    const current = ++request;
    state.importPreview = null;
    state.importErrors = [];
    app.querySelector("#lesson-preview")?.remove();
    if (!file) return;
    try {
      if (file.size > IO.MAX_BYTES) {
        state.importErrors = [{ cs: "Soubor je příliš velký.", en: "File too large." }];
      } else {
        const text = await file.text();
        if (current !== request || !event.target.isConnected) return;
        const result = IO.parseLessonText(text, file.size);
        state.importPreview = result.lesson;
        state.importErrors = result.errors;
      }
    } catch {
      if (current !== request || !event.target.isConnected) return;
      state.importErrors = [{ cs: "Soubor se nepodařilo přečíst.", en: "The file could not be read." }];
    }
    render();
    app.querySelector("#lesson-errors, #lesson-preview")?.focus();
  }

  function download() {
    const item = validate();
    if (!item) return;
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([JSON.stringify(item)], { type: "application/json" }));
    link.download = "teachers-study-lesson.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    state.draftDirty = false;
  }

  function bind() {
    app.querySelectorAll("[data-copy]").forEach((button) => button.addEventListener("click", () => copy(button.dataset.copy)));
    app.querySelector("#approve-draft")?.addEventListener("click", () => {
      if (!state.context.complete || !state.useDraft || !validate()) return;
      state.draftApproved = true;
      render();
    });
    if (state.view !== "builder") return;
    const draft = state.draft;
    const blocks = draft.blocks;
    function listen(selector, event, handler) {
      app.querySelectorAll(selector).forEach((element) => element.addEventListener(event, () => handler(element)));
    }
    function resize(index, value) {
      const block = blocks[index];
      block.minutes = value;
      if (block.alternative) block.alternative.minutes = value;
      update(`[data-duration="${index}"]`);
    }

    listen("#new-draft", "click", () => {
      if (!allowReplacement()) return;
      state.draft = blankDraft();
      update("[data-theme]");
    });
    listen("[data-draft]", "change", (select) => {
      const key = select.dataset.draft;
      if (key === "chapterId") {
        if (!allowReplacement()) {
          select.value = draft.chapterId;
          return;
        }
        state.draft = { ...blankDraft(), minutes: draft.minutes, level: draft.level, chapterId: select.value };
      } else {
        draft[key] = key === "minutes" ? Number(select.value) : select.value;
      }
      update(`[data-draft="${key}"]`);
    });
    listen("[data-theme], [data-student]", "input", (field) => {
      if (field.hasAttribute("data-theme")) draft.theme = field.value;
      else blocks[field.dataset.student].student = field.value;
      resetApproval();
      app.querySelector("#lesson-preview")?.remove();
      app.querySelector("#lesson-errors")?.remove();
    });
    listen("[data-add]", "click", (button) => {
      blocks.push(newBlock(button.dataset.add));
      update(`[data-duration="${blocks.length - 1}"]`);
    });
    listen("[data-apply]", "click", (button) => {
      const index = button.dataset.apply;
      const type = app.querySelector(`[data-replace="${index}"]`).value;
      const { minutes, sceneId } = blocks[index];
      const replacement = newBlock(type, minutes);
      if (sceneId && replacement.sceneId) replacement.sceneId = sceneId;
      if (!window.confirm(t("Nahradit obsah bloku a zachovat jeho čas?", "Replace this block and keep its time?"))) return;
      blocks[index] = replacement;
      update(`[data-replace="${index}"]`);
    });
    listen("[data-block-scene]", "change", (select) => {
      const block = blocks[select.dataset.blockScene];
      if (select.value) block.sceneId = select.value;
      else delete block.sceneId;
      update(`[data-block-scene="${select.dataset.blockScene}"]`);
    });
    listen("[data-picture]", "change", (select) => {
      blocks[select.dataset.picture].illustrationId = select.value;
      update(`[data-picture="${select.dataset.picture}"]`);
    });
    listen("[data-remove]", "click", (button) => {
      const index = Number(button.dataset.remove);
      blocks.splice(index, 1);
      update(blocks.length ? `[data-remove="${Math.min(index, blocks.length - 1)}"]` : "[data-add]");
    });
    listen("[data-move]", "click", (button) => {
      const index = Number(button.dataset.move);
      const next = index + Number(button.dataset.dir);
      if (next < 0 || next >= blocks.length) return;
      const [item] = blocks.splice(index, 1);
      blocks.splice(next, 0, item);
      update(`[data-move="${next}"]:not(:disabled)`);
    });
    listen("[data-longer]", "click", (button) => resize(button.dataset.longer, Math.min(90, blocks[button.dataset.longer].minutes + 1)));
    listen("[data-duration]", "change", (input) => resize(input.dataset.duration, Number(input.value)));
    listen("#export-lesson", "click", download);
    listen("#present-draft", "click", () => activate("present-setup"));
    listen("#print-draft", "click", () => activate("print"));
    app.querySelector("#import-lesson").addEventListener("change", readFile);
    listen("#confirm-import", "click", () => {
      if (!state.importPreview || !allowReplacement()) return;
      state.draft = state.importPreview;
      update("[data-theme]");
    });
    listen("#cancel-import", "click", () => {
      state.importPreview = null;
      render();
      app.querySelector("#import-lesson").focus();
    });
  }

  return { view, bind, activeLesson, activate, approval };
}
