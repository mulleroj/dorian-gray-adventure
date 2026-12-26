import { excerpts } from "./excerpts.js";
import { method } from "./methodology.js";
import { rubric, lessonGuidance, sentenceSupport } from "./guide.js";

export function createPrint({ state, editor, source, A, t, esc, pair, shell, activity, promptFor, resolvedViews, blockView, excerptAllowed, TYPE_LABELS, PRINT_LABELS }) {
  function printBody() {
    const item = editor.activeLesson();
    if (!item) return `<p>${t("Zkontrolujte přípravu.", "Review the lesson.")}</p>`;
    const kind = state.printKind;
    if (kind === "teacher") {
      const selected = state.useDraft ? [] : excerpts.views(item, state.level);
      const outline = item.blocks.map((block, index) => {
        const view = selected[index] || blockView(block, state.context);
        const content = state.portrait && view.illustration ? [view.heading, view.illustration.alt] : selected.length ? [view.heading, ...view.paragraphs, ...view.words.map((word) => word.term)]
          : [block.student, source.scenes[block.sceneId]?.title, block.activityId && promptFor(activity(block.activityId), false),
            block.illustrationId && A.illustration(block.illustrationId)?.alt];
        const fallback = block.alternative;
        return `<li><strong>${esc(pair(TYPE_LABELS[block.type]))}</strong> · ${block.minutes} min
          <p>${esc(state.lang === "cs" ? block.methodCs : block.methodEn)}</p>
          ${content.filter(Boolean).map((text) => `<p lang="en">${esc(text)}</p>`).join("")}
          ${fallback ? `<p>${view.usedAlternative ? t("Použitá náhrada", "Selected alternative") : t("Náhrada", "Alternative")} · ${fallback.minutes} min
            ${esc(state.lang === "cs" ? fallback.methodCs : fallback.methodEn)} ${esc(fallback.student || source.scenes[fallback.sceneId]?.title)}</p>` : ""}
        </li>`;
      });
      return `<h1>${esc(item.theme)}</h1><p>${esc(state.lang === "cs" ? item.goalCs : item.goalEn)}</p>
        <p>${esc(state.lang === "cs" ? item.warningCs : item.warningEn)}</p>
        ${state.useDraft ? "" : lessonGuidance(item, state.level, state.lang, esc)}<ol>${outline.join("")}</ol>`;
    }
    if (kind === "assessment") {
      const pack = method.assessment;
      return `<h1>${t("Hodnocení", "Assessment")}</h1><p>${t("Bez známek.", "No grades.")}</p><ul>${(state.lang === "cs" ? pack.cs : pack.en).map((line) => `<li>${esc(line)}</li>`).join("")}</ul>${rubric()}`;
    }
    if (!excerptAllowed(item) && (!state.context.complete || (!state.useDraft && item.kind === "no-previous-reading"))) {
      return `<h1>${t("Žákovský list", "Student sheet")}</h1><p>${t("Žákovský tisk čeká na potvrzený kontext třídy.", "Student print waits for a confirmed class context.")}</p>`;
    }
    const views = resolvedViews(item);
    if (views.length !== item.blocks.length) {
      return `<h1>${kind === "discussion" ? "Discussion" : t("Žákovský list", "Student sheet")}</h1>
        <p>${t("Ověřte dostupnost všech bloků.", "Check availability of every block.")}</p>`;
    }
    if (kind === "discussion") {
      const talk = views.filter((view) => view.block.type === "discussion" || view.block.type === "reflection");
      return `<h1>Discussion</h1>${talk.map((view) => `<p>${esc(view.heading)}</p>`).join("") || `<p>${t("Pro tento kontext není bezpečná diskusní otázka.", "There is no safe discussion question for this context.")}</p>`}`;
    }
    return `<h1>${esc(item.theme)}</h1><p>You may answer in English, Czech or both.</p>${views.map((view) => `<section><p><strong>${esc(view.label)} · ${view.block.minutes} min</strong></p><p>${esc(view.heading)}</p>
      ${view.illustration ? `<img class="lit" src="${esc(view.illustration.src)}" alt="${esc(view.illustration.alt)}">` : ""}${view.paragraphs.map((paragraph) => `<p>${esc(paragraph)}</p>`).join("")}${view.words.map((word) => `<p>${esc(word.term)}${word.meaning ? " — " + esc(word.meaning) : ""}</p>`).join("")}</section>`).join("")}${state.useDraft ? "<p>________________________________</p>" : sentenceSupport(item, state.level, esc) + writingSpace(item)}`;
  }

  function printView() {
    return shell(t("Tisk", "Print"), `${editor.approval()}<div class="row no-print">${Object.keys(PRINT_LABELS).map((name) => `<button type="button" data-print="${name}">${esc(pair(PRINT_LABELS[name]))}</button>`).join("")}<button type="button" id="do-print">${t("Tisknout", "Print")}</button></div><p class="no-print">${esc(pair(PRINT_LABELS[state.printKind]))}</p><article class="print-sheet" lang="${["student","discussion"].includes(state.printKind) ? "en" : state.lang}">${printBody()}</article>`);
  }

  return { printView };
}

// Keep writing space independent of answers, local storage and teacher materials.
export function writingSpace(item) {
  const lines = (label, n) => `<div class="writing"><strong>${label}</strong>${'<div class="ruled"></div>'.repeat(n)}</div>`;
  if (item.kind === "no-previous-reading") return lines("Words",3) + lines("Quotation",2) + lines("My answer",4) + lines("What the passage cannot tell us",2);
  if (item.minutes === 15) return lines("Quotation",1) + lines("My answer · Which word helped?",3);
  if (item.minutes === 30) return lines("Evidence",2) + lines("One view",3) + lines("Another view",3) + lines("My reflection",2);
  if (item.minutes === 45) return lines("Evidence",2) + lines("Explanation",5) + lines("An alternative",3) + lines("My conclusion",2);
  return '<div class="parallel">' + lines("First detail",5) + lines("Second detail",5) + '</div>' +
    lines("My argument and a counterargument",8) + lines("Review · What will I keep or revise? Why?",4);
}
