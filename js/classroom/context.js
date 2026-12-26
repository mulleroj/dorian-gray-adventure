
export function createContextForm({ app, state, source, A, t, esc, pair, shell, render, FATE_LABELS, PORTRAIT_NAMES, PORTRAIT_NAMES_EN }) {
  // Persist only the list for review in this tab, never authority to project it.
  const key = "dorian-class-scenes";
  function remember(ctx) {
    try {
      if (!ctx) sessionStorage.removeItem(key);
      else sessionStorage.setItem(key, JSON.stringify({ version: 1, chapter: ctx.chapterId, scenes: ctx.reachedScenes }));
    } catch { /* Storage is optional. */ }
  }
  function restore() {
    try {
      const data = JSON.parse(sessionStorage.getItem(key));
      if (data?.version !== 1 || !source.chapters.some(ch => ch.id === data.chapter) ||
          !Array.isArray(data.scenes) || !data.scenes.every(id => source.sceneOrder.includes(id))) return;
      const ctx = A.emptyContext();
      ctx.chapterId = data.chapter;
      ctx.reachedScenes = [...new Set(data.scenes)];
      if (A.validateContext(ctx).ok) state.contextDraft = ctx;
    } catch { /* Never trust a damaged session. */ }
  }
  restore();
  function draftContext() {
    if (!state.contextDraft) state.contextDraft = JSON.parse(JSON.stringify(state.context));
    return state.contextDraft;
  }

  function contextView() {
    const ctx = draftContext();
    const scenes = source.sceneOrder.filter((id) => source.scenes[id].chapterId === ctx.chapterId);
    const specific = ctx.pathMode === "specific";
    const decisionScenes = specific ? source.sceneOrder.filter((id) => source.scenes[id].choices.length && ctx.reachedScenes.includes(id)) : [];
    return shell(t("Kontext třídy", "Class context"), `
      <p>${t("Tento kontext se nebere z uložené pozice učitele. Neznámý údaj se nedoplňuje. Potvrďte jen to, co četla celá třída.", "This context is not taken from the teacher's saved place. An unknown item is not filled in. Confirm only what the whole class has read.")}</p>
      <label>${t("Kapitola", "Chapter")} <select id="ctx-chapter">${source.chapters.map((item) => `<option value="${item.id}" ${ctx.chapterId === item.id ? "selected" : ""}>${esc(item.number + " · " + item.title)}</option>`).join("")}</select></label>
      <fieldset><legend>${t("Společná četba po zvolenou scénu", "Shared reading through a scene")}</legend>
        <p>${t("Vyberte jen souvislou četbu celé třídy. Výběr nahradí dosavadní návrh a vynechá volitelné scény. Zkontrolujte jej a potvrďte níže. Po obnovení karty se vrátí jen seznam potvrzených scén k nové kontrole.", "Only select a continuous reading shared by everyone. This replaces the draft and skips optional scenes. Review and confirm below. Reloading this tab restores only the confirmed scene list for review.")}</p>
        <select id="through-scene" aria-label="${t("Poslední společná scéna","Last shared scene")}">${scenes.filter(id=>!source.rules.optionalScenes.includes(id)).map(id => `<option value="${esc(id)}">${esc(source.scenes[id].title)}</option>`).join("")}</select>
        <button id="select-through">${t("Vybrat vše až sem","Select through here")}</button>
        <button id="clear-context">${t("Vymazat kontext","Clear context")}</button>
        <details><summary>${t("Přehled scén","Review scenes")} (${ctx.reachedScenes.length})</summary><ol>${source.sceneOrder.filter(id=>ctx.reachedScenes.includes(id)).map(id=>`<li>${esc(source.scenes[id].title)}</li>`).join("")}</ol></details>
      </fieldset>
      <fieldset><legend>${t("Scény, které přečetla celá třída", "Scenes the whole class has read")} · ${esc(source.chapters.find(ch => ch.id === ctx.chapterId).title)}</legend>${scenes.map((id) => `<label><input type="checkbox" data-scene="${id}" ${ctx.reachedScenes.includes(id) ? "checked" : ""}> ${esc(source.scenes[id].title)}</label><br>`).join("")}</fieldset>
      <label>${t("Příběhová cesta", "Story path")} <select id="ctx-path">
        <option value="unknown" ${ctx.pathMode === "unknown" ? "selected" : ""}>${t("Zatím nevím", "Not known yet")}</option>
        <option value="mixed" ${ctx.pathMode === "mixed" ? "selected" : ""}>${t("Žáci četli různé cesty", "Students read different paths")}</option>
        <option value="specific" ${ctx.pathMode === "specific" ? "selected" : ""}>${t("Celá třída četla stejnou cestu", "The whole class read the same path")}</option>
      </select></label>
      <p>${t("Osud postavy, zakončení a rozhodnutí lze potvrdit jen při stejné cestě. Při různých cestách se ukáže jen obsah společný všem.", "A fate, an ending, and decisions can be confirmed only for one shared path. With different paths, only content common to every path is shown.")}</p>
      ${specific ? Object.keys(FATE_LABELS).map((key) => `<label>${esc(pair(FATE_LABELS[key].label))} <select data-fact="${key}"><option value="unknown" ${ctx.facts[key] === "unknown" || !ctx.facts[key] ? "selected" : ""}>${t("Zatím nevím", "Not known yet")}</option>${Object.keys(FATE_LABELS[key].values).map((value) => `<option value="${value}" ${ctx.facts[key] === value ? "selected" : ""}>${esc(pair(FATE_LABELS[key].values[value]))}</option>`).join("")}</select></label>`).join("") : ""}
      ${specific ? `<fieldset><legend>${t("Rozhodnutí, která třída udělala společně", "Decisions the class made together")}</legend>${decisionScenes.length ? decisionScenes.map((id) => {
        const scene = source.scenes[id];
        const current = ctx.choices[id] || "unknown";
        return `<label>${esc(scene.title)}${scene.decisionLabel ? " — " + esc(scene.decisionLabel) : ""} <select data-choice="${id}"><option value="unknown" ${current === "unknown" ? "selected" : ""}>${t("Zatím nevím", "Not known yet")}</option>${scene.choices.map((choice) => `<option value="${esc(choice.id)}" ${current === choice.id ? "selected" : ""}>${esc(choice.label)}</option>`).join("")}</select></label>`;
      }).join("") : `<p>${t("Nejdřív potvrďte scény s rozhodnutím.", "Confirm the decision scenes first.")}</p>`}</fieldset>` : ""}
      <fieldset><legend>${t("Podoby portrétu, které už viděl každý žák", "Portrait forms every student has already seen")}</legend>${[0, 1, 2, 3, 4, 5, 6].map((stage) => `<label><input type="checkbox" data-portrait="${stage}" ${ctx.availablePortraits.includes(stage) ? "checked" : ""}> ${stage + 1}. ${esc(state.lang === "cs" ? PORTRAIT_NAMES[stage] : PORTRAIT_NAMES_EN[stage])}</label><br>`).join("")}</fieldset>
      <label>${t("Kniha dokončena", "Book finished")} <select id="ctx-finished"><option value="unknown" ${ctx.bookFinished === "unknown" ? "selected" : ""}>${t("Zatím nevím", "Not known yet")}</option><option value="yes" ${ctx.bookFinished === true ? "selected" : ""}>${t("Ano", "Yes")}</option><option value="no" ${ctx.bookFinished === false ? "selected" : ""}>${t("Ne", "No")}</option></select></label>
      <label>${t("Citlivý obsah", "Sensitive content")} <select id="ctx-sensitive">
        <option value="unknown" ${ctx.sensitiveMode === "unknown" ? "selected" : ""}>${t("Zatím nevím", "Not known yet")}</option>
        <option value="full" ${ctx.sensitiveMode === "full" ? "selected" : ""}>${t("Plná četba", "Full reading")}</option>
        <option value="shorter" ${ctx.sensitiveMode === "shorter" ? "selected" : ""}>${t("Zkrácená varianta", "Shorter version")}</option>
      </select></label>
      <p>${t("Plná četba ukáže označenou citlivou větu. Zkrácená varianta ji vynechá, nebo použije kratší větu knihy. Dokud režim není potvrzený, citlivá větev zůstane skrytá.", "Full reading shows the marked sensitive sentence. The shorter version omits it or uses the book's shorter sentence. Until the mode is confirmed, the sensitive branch stays hidden.")}</p>
      <p><button type="button" id="confirm-context">${t("Potvrdit kontext", "Confirm context")}</button></p>
      <div id="context-messages" role="alert">${state.contextErrors.length ? `<ul>${state.contextErrors.map((item) => `<li>${esc(t(item.cs, item.en))}</li>`).join("")}</ul>` : ""}
      ${state.contextWarnings.length ? `<ul>${state.contextWarnings.map((item) => `<li>${esc(t(item.cs, item.en))}</li>`).join("")}</ul>` : ""}
      </div>${state.context.complete ? `<button id="review-class" type="button" data-view="present-setup">${t("K projekci vybrané hodiny", "Review selected lesson")}</button>` : ""}
      <p id="context-status" role="status">${state.context.complete ? t("Kontext je potvrzený.", "The context is confirmed.") : t("Kontext zatím není potvrzený.", "The context is not confirmed yet.")}</p>
    `);
  }
  function markContextDirty() {
    remember(null);
    state.excerptId = null;
    state.draftApproved = false;
    state.contextErrors = [];
    state.contextWarnings = [];
    app.querySelector("#review-class")?.remove();
    const status = app.querySelector("#context-status");
    if (status) status.textContent = t("Změněno. Potvrďte kontext znovu.", "Changed. Confirm the context again.");
    app.querySelector("#context-messages")?.replaceChildren();
    draftContext().complete = false;
    state.context.complete = false;
  }
  function bindContext() {
    app.querySelector("#select-through")?.addEventListener("click", () => {
      const end = source.sceneOrder.indexOf(app.querySelector("#through-scene").value);
      if (end < 0) return;
      const fresh = A.emptyContext();
      fresh.chapterId = draftContext().chapterId;
      fresh.reachedScenes = source.sceneOrder.slice(0, end + 1).filter(id => !source.rules.optionalScenes.includes(id));
      state.contextDraft = fresh;
      markContextDirty();
      render();
    });
    app.querySelector("#clear-context")?.addEventListener("click", () => {
      state.context = A.emptyContext();
      state.contextDraft = null;
      markContextDirty();
      render();
    });
    const chapterSelect = app.querySelector("#ctx-chapter");
    if (chapterSelect) chapterSelect.addEventListener("change", () => { draftContext().chapterId = chapterSelect.value; markContextDirty(); render(); });
    app.querySelectorAll("[data-scene]").forEach((input) => input.addEventListener("change", () => {
      const ctx = draftContext();
      const id = input.dataset.scene;
      ctx.reachedScenes = ctx.reachedScenes.filter((item) => item !== id);
      if (input.checked && A.scene(id)) ctx.reachedScenes.push(id);
      else delete ctx.choices[id];
      markContextDirty();
      render();
    }));
    app.querySelectorAll("[data-fact]").forEach((select) => {
      select.addEventListener("change", () => { draftContext().facts[select.dataset.fact] = select.value; markContextDirty(); });
    });
    app.querySelectorAll("[data-choice]").forEach((select) => {
      select.addEventListener("change", () => {
        const ctx = draftContext();
        if (select.value === "unknown") delete ctx.choices[select.dataset.choice];
        else ctx.choices[select.dataset.choice] = select.value;
        markContextDirty();
      });
    });
    const path = app.querySelector("#ctx-path");
    if (path) path.addEventListener("change", () => {
      const ctx = draftContext();
      ctx.pathMode = path.value;
      if (path.value !== "specific") {
        ctx.choices = {};
        A.FACT_KEYS.forEach((key) => { ctx.facts[key] = "unknown"; });
      }
      markContextDirty();
      render();
    });
    app.querySelectorAll("[data-portrait]").forEach((input) => input.addEventListener("change", () => {
      const ctx = draftContext();
      const stage = Number(input.dataset.portrait);
      ctx.availablePortraits = ctx.availablePortraits.filter((item) => item !== stage);
      if (input.checked) ctx.availablePortraits.push(stage);
      markContextDirty();
    }));
    const finished = app.querySelector("#ctx-finished");
    if (finished) finished.addEventListener("change", () => {
      draftContext().bookFinished = finished.value === "yes" ? true : finished.value === "no" ? false : "unknown";
      markContextDirty();
    });
    const sensitive = app.querySelector("#ctx-sensitive");
    if (sensitive) sensitive.addEventListener("change", () => { draftContext().sensitiveMode = sensitive.value; markContextDirty(); });
    app.querySelector("#confirm-context")?.addEventListener("click", () => {
      const ctx = draftContext();
      const result = A.validateContext(ctx);
      state.contextErrors = result.errors;
      if (!ctx.reachedScenes.length) state.contextErrors.push({cs:"Potvrďte alespoň jednu scénu.", en:"Confirm at least one scene."});
      state.contextWarnings = result.warnings;
      if (!result.ok || !ctx.reachedScenes.length) {
        state.context.complete = false;
        render();
        return;
      }
      ctx.complete = true;
      remember(ctx);
      state.context = JSON.parse(JSON.stringify(ctx));
      render();
    });
  }

  return { contextView, bindContext };
}
