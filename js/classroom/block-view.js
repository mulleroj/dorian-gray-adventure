import { cards } from "./lessons.js";
import { glossarySpans } from "../glossary.js";
import { excerpts } from "./excerpts.js";
import { support } from "./block-support.js";

export function createBlockViews({ state, source, A, editor, t, esc, activity, glossary, promptFor, TYPE_LABELS, SAFE_ALTERNATIVE }) {
  function presentationLesson() {
    return state.presentation?.lesson || editor.activeLesson();
  }

  function excerptAllowed(item) {
    return !state.useDraft && item?.kind === "no-previous-reading" && state.excerptId === item.id;
  }

  function resolvedViews(item) {
    if (state.useDraft && !state.draftApproved) return [];
    if (!state.useDraft && item.kind === "no-previous-reading") {
      return excerptAllowed(item) ? excerpts.views(item, state.level) : [];
    }
    return item.blocks.map((block) => blockView(block, state.context))
      .filter((view) => view.status === "confirmed" && view.block);
  }

  // One block model for presentation, student print, and the discussion sheet.
  function blockView(block, context, options) {
    const teacher = options && options.teacher;
    const resolved = A.resolveBlock(block, context);
    const used = resolved.block;
    const status = resolved.status;
    const view = {
      status,
      usedAlternative: resolved.usedAlternative,
      originalStatus: resolved.originalStatus || status,
      block: used,
      label: used ? TYPE_LABELS[used.type][1] : "",
      heading: "",
      paragraphs: [],
      words: [],
      evidence: [],
      illustration: null,
      illustrationNote: "",
      thought: null,
      studentLine: ""
    };
    if (!used || status !== "confirmed") {
      view.studentLine = teacher ? t("Pro tento kontext není bezpečný obsah.", "There is no safe content for this context.") : "";
      return view;
    }
    const sceneId = used.sceneId || (used.requires && used.requires.sceneId) || (used.activityId && activity(used.activityId) ? activity(used.activityId).hostScene : null);
    if (used.type === "reading" && sceneId) {
      const text = A.sceneText(sceneId, context);
      view.heading = source.scenes[sceneId].title;
      view.paragraphs = text.paragraphs;
    } else if (used.type === "vocabulary" && sceneId) {
      const focus = !state.useDraft && used.student ? used.student.split(",").map(term => term.trim()) : [];
      const text = A.sceneText(sceneId, context);
      // The scene dictionary can include other paths and withheld sensitive words.
      const terms = focus.length ? focus : [...new Set(text.paragraphs.flatMap(line =>
        glossarySpans(line, source.scenes[sceneId].terms).map(match => match.term)))];
      view.heading = "Choose one word. How does it help you read this passage?";
      if (!terms.length) {
        view.paragraphs = text.paragraphs.slice(0, 1);
        if (!view.paragraphs.length) view.heading = "Choose one word from your reading. What does it suggest?";
      }
      view.words = terms.map((term) => ({ term, meaning: glossary(term) }));
    } else if (used.type === "illustration") {
      const item = A.illustration(used.illustrationId);
      if (item && ((item.kind === "portrait" && A.portraitState(context, item.stage) === "confirmed") || (item.kind !== "portrait" && A.sceneState(context, item.firstScene) === "confirmed"))) {
        view.illustration = item;
        view.heading = item.alt;
        view.illustrationNote = item.description;
      }
    } else if (used.type === "interpretation") {
      const item = activity(used.activityId);
      view.heading = item ? promptFor(item, false) : (used.student || SAFE_ALTERNATIVE);
      if (item) view.evidence = A.evidenceFor(item.id, context).map((entry) => entry.text);
    } else if (used.type === "comprehension") {
      view.heading = used.student || "";
      const key = (presentationLesson().chapterId || state.chapterId) + "|" + (used.student || "");
      const rows = support.evidence[key] || [];
      view.evidence = rows.filter((row) => A.sentenceAvailable(row.sceneId, row.text, context)).map((row) => row.text);
      if (!view.evidence.length && sceneId) {
        const text = A.sceneText(sceneId, context);
        view.evidence = text.paragraphs.slice(0, 1);
      }
    } else {
      view.heading = used.activityId && activity(used.activityId) ? promptFor(activity(used.activityId), false) : (used.student || "");
    }
    if (!state.useDraft && !resolved.usedAlternative) {
      const lesson = presentationLesson();
      if (lesson.minutes === 90 && used.type === "reflection") {
        const second = A.resolveBlock(lesson.blocks[2], context);
        view.paragraphs.push(second.usedAlternative || second.status !== "confirmed"
          ? "Which reading fits both details better?" : "Which reading fits both passages better?");
      }
      if (used.type === "opening") view.heading = cards[lesson.chapterId][state.level];
      if (lesson.minutes === 15 && used.type === "comprehension") view.paragraphs.push("Which word helped?");
    }
    if (!view.heading && view.paragraphs.length) view.heading = view.paragraphs[0];
    view.studentLine = view.heading || view.paragraphs[0] || (view.words[0] ? view.words.map((word) => word.term).join(", ") : "") || view.label;
    if (sceneId) view.thought = A.selectThought(sceneId, context);
    if (!state.useDraft && state.portrait && block.type === "interpretation") {
      const option = portraitFor(presentationLesson(), context);
      if (option?.image) {
        view.heading = view.studentLine = option.question;
        view.illustration = option.image;
        view.illustrationNote = option.image.description;
        view.evidence = [];
        view.thought = null;
      }
    }
    return view;
  }

  function visibleBlocks() {
    const item = presentationLesson();
    return item ? resolvedViews(item) : [];
  }

  // R83-06 is enabled on eligible templates. No mutation of templates or exports.
  const proposals = {
    "chapter-3": [3, "Which detail might Dorian want to keep private? Compare it with one line from Basil."],
    "chapter-4": [4, "Compare one visible detail with one rumour. What does neither prove about Dorian's habits?"],
    "chapter-6": [6, "What does this portrait show after the choice? Use one line to explain what the image cannot tell us."]
  };

  function portraitFor(item, ctx) {
    const proposal = proposals[item.chapterId];
    if (!proposal || item.kind !== "after-reading" || item.minutes !== 45) return null;
    const [stage, question] = proposal;
    const confirmed = ctx.complete && A.portraitState(ctx, stage) === "confirmed" &&
      (stage !== 6 || (ctx.bookFinished === true && ctx.pathMode === "specific" &&
       ["truth-faced", "secret-kept"].includes(ctx.facts.chapterSixOutcome)));
    return { question, image: confirmed ? A.illustration("portrait-" + stage) : null };
  }

  function portraitOption(item) {
    const proposal = portraitFor(item, state.context);
    if (!proposal) return "";
    return `<article class="card"><label><input id="portrait-option" type="checkbox" ${state.portrait ? "checked" : ""}>
    ${t("Interpretace s portrétem · 12 minut", "Interpreting a portrait · 12 minutes")}</label>
    <p lang="en">${esc(proposal.question)}</p>
    <p>${proposal.image ? t("Podoba je potvrzená. Vypnutím obnovíte původní zadání.", "The image is confirmed. Clear the box to restore the original task.") :
    t("Chybí potvrzení podoby nebo společného konce. Zůstává úkol s textem.", "The image or shared ending is unconfirmed. Keep the text task.")}</p></article>`;
  }

  return { presentationLesson, excerptAllowed, resolvedViews, blockView, visibleBlocks, portraitOption };
}
