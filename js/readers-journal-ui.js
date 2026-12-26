import { READING_ACTIVITY_STORAGE } from "./reading-activity-data.js";
import { editionLabel } from "./reading-activity-engine.js";
import { bindInterrupted } from "./reading-activity-ui.js";
import { createActivityStore } from "./reading-activity-store.js";
import {
  BETWEEN_THE_LINES_IDS,
  JOURNAL_LINKS,
  JOURNAL_SECTIONS,
  activityById,
  activityPrompt,
  choiceLabel,
  choiceReflection,
  comparisonState,
  currentStoryContext,
  documentedPortraitForms,
  finalReflectionAvailable,
  hiddenCompletedRecords,
  literaryTitle,
  noteVisibility,
  portraitNoteAllowed,
  readingIdFor,
  documentedScene as sceneReached,
  sceneTitle,
  documentedEvidence as storedEvidence,
  storyConsequences,
  visibleRecord
} from "./readers-journal-engine.js";
import { JOURNAL_STORAGE, createJournalStore, saveJournalNote } from "./readers-journal-store.js";

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

const FOLIO = {
  "first-impressions": 2,
  "between-the-lines": 3,
  "words-as-evidence": 4,
  "changing-portrait": 5,
  "choices-and-consequences": 6,
  "changing-my-mind": 7,
  "personal-notes": 8,
  "final-reflection": 9
};

export function journalHash(section) {
  return section ? "#journal/" + section : "#journal";
}

export function parseJournalHash(hash) {
  if (hash === "#journal") return { open: true, section: null };
  const match = /^#journal\/([a-z0-9-]+)$/.exec(hash || "");
  if (!match) return { open: false, section: null };
  const known = JOURNAL_SECTIONS.some((item) => item.id === match[1]);
  return { open: true, section: known ? match[1] : null };
}

function storageMessage(result) {
  if (result.reason === "no-lock") return "This note cannot be saved safely in this browser. Copy your text before leaving.";
  if (result.reason === "stale") return "This note was changed in another tab. Copy your text before you continue.";
  if (result.reason === "unavailable") return "The journal could not be read. This note was not saved.";
  if (result.reason === "lock-failed") return "The journal lock could not be obtained. This note was not saved.";
  if (result.reason === "write-failed") return "This note was not saved. Copy your text before leaving.";
  if (result.reason === "write-restored") return "The save could not be verified. The previous journal was restored. Copy your text before you continue.";
  if (result.reason === "uncertain-storage") return "The journal storage is uncertain. Further saves are blocked. Copy your text before leaving.";
  return "This note could not be saved safely.";
}

function interpretation(text) {
  return `<p class="journal-interpretation">${escapeHtml(text)}</p>`;
}

function evidenceList(items) {
  return (items || []).map((text) => `<blockquote class="journal-evidence" lang="en"><p>${escapeHtml(text)}</p>${editionLabel(text)}</blockquote>`).join("");
}

function questionReveal(activity, record) {
  const question = activity && activityPrompt(activity, record);
  if (!question) return "";
  return `<details class="journal-question"><summary>View the original question</summary><p lang="en">${escapeHtml(question)}</p></details>`;
}

function pen(link, label) {
  return `<button class="journal-pen no-print" type="button" data-new-note="${escapeHtml(link)}" aria-label="${escapeHtml(label)}"><span class="journal-pen-mark" aria-hidden="true">✎</span><span>${escapeHtml(label)}</span></button>`;
}

export function createReadersJournal(options = {}) {
  const activityStore = options.activityStore ?? createActivityStore({ key: options.activityKey ?? READING_ACTIVITY_STORAGE.playerKey, storage: options.storage });
  const journalStore = options.journalStore ?? createJournalStore({ key: options.journalKey ?? JOURNAL_STORAGE.playerKey, storage: options.storage, locks: options.locks });
  const getState = options.getState;
  const getReading = options.getReading ?? (() => ({ skipSensitive: false }));
  const onReturn = options.onReturn ?? (() => {});
  const announce = options.announce ?? (() => {});
  const dialogs = options.dialogs ?? {};

  const view = {
    section: null,
    lastFocus: null,
    printSelection: null,
    pendingDelete: null,
    editingNote: null,
    draftNoteId: null,
    relinkOnly: false
  };

  function state() {
    return getState?.() ?? null;
  }

  function reading() {
    return getReading() ?? {};
  }

  function loadActivities() {
    return activityStore.read();
  }

  function loadJournal() {
    return journalStore.read();
  }

  function notesForReading(journal) {
    const id = readingIdFor(state());
    if (!id) return [];
    return Object.values(journal?.notes || {}).filter((note) => note.readingId === id && note.status !== "deleted");
  }

  function visibleNotes(journal) {
    return notesForReading(journal).filter((note) => noteVisibility(note, state(), reading(), loadActivities().store).show);
  }

  function pageChrome(inner, sectionId) {
    const folio = FOLIO[sectionId] || "";
    return `${inner}<p class="journal-folio" aria-hidden="true">${folio ? "p. " + folio : ""}</p>`;
  }

  function relatedNotes(journal, predicate) {
    return visibleNotes(journal).filter(predicate);
  }

  function noteContinuation(notes) {
    return notes.map((note) => `<p class="journal-note-continue">${escapeHtml(note.text)}</p>`).join("");
  }

  function renderTitle() {
    return `<article class="journal-book" id="journal-title-page">
      <p class="journal-ornament" aria-hidden="true">✦</p>
      <h1 class="journal-page-title">The Reader's Journal</h1>
      <p>Reflections in the Mirror</p>
      <p>Every reading leaves a trace.</p>
      <div class="journal-row">
        <button class="button" type="button" data-open-section="first-impressions">Open the journal</button>
        <button class="button" type="button" data-journal-return>Return to reading</button>
      </div>
      <nav aria-label="Journal parts">
        <p class="journal-quiet">Go to a part</p>
        <ul class="journal-section-links">${JOURNAL_SECTIONS.map((item) => `<li><button type="button" data-open-section="${item.id}">${escapeHtml(item.title)}</button></li>`).join("")}</ul>
      </nav>
    </article>`;
  }

  function activityBlock(activityId, journal, activities, forPrint, heading) {
    const activity = activityById(activityId);
    if (!activity) return "";
    if (!sceneReached(state(), activity.hostScene)) return "";
    const found = visibleRecord(activityId, activities, state(), reading());
    const hidden = hiddenCompletedRecords(activityId, activities, state(), reading());
    const title = heading || literaryTitle(activityId);
    if (!found && hidden.length) {
      return `<article class="journal-entry journal-literary"><h2>${escapeHtml(title)}</h2><p>An earlier interpretation belongs to a different story path and is kept without being shown.</p></article>`;
    }
    if (!found) return "";
    if (found.record.status === "skipped") {
      return `<article class="journal-entry journal-literary"><h2>${escapeHtml(title)}</h2><p>You skipped this reflection.</p></article>`;
    }
    if (found.record.status !== "completed") return "";
    const notes = relatedNotes(journal, (note) => note.linkType === "scene" && note.linkedObjectId === activity.hostScene);
    return `<article class="journal-entry journal-literary"><h2>${escapeHtml(title)}</h2>
      <p class="journal-chapter-mark">Chapter ${activity.chapter}</p>
      ${interpretation(found.record.originalAnswer)}
      ${evidenceList(found.record.originalEvidence)}
      ${found.record.laterAnswer ? `<p class="journal-later-mark">Later I wrote</p>${interpretation(found.record.laterAnswer)}${evidenceList(found.record.laterEvidence)}` : ""}
      ${questionReveal(activity, found.record)}
      ${forPrint ? "" : noteContinuation(notes)}
      ${pen("scene:" + activity.hostScene, "Write a note")}</article>`;
  }

  function renderFirst(journal, activities, forPrint) {
    const people = [
      { name: "Dorian", id: "B1" },
      { name: "Sibyl", id: "B2" },
      { name: "Basil", id: "B4" }
    ];
    const blocks = people.map((person) => {
      const activity = activityById(person.id);
      if (!sceneReached(state(), activity.hostScene)) {
        return `<article class="journal-entry journal-literary"><h2>${person.name}</h2><p class="journal-quiet">No first impression has been written.</p></article>`;
      }
      const found = visibleRecord(person.id, activities, state(), reading());
      const hidden = hiddenCompletedRecords(person.id, activities, state(), reading());
      if (!found && hidden.length) {
        return `<article class="journal-entry journal-literary"><h2>${person.name}</h2><p>An earlier impression belongs to a different story path and is kept without being shown.</p></article>`;
      }
      if (!found) return `<article class="journal-entry journal-literary"><h2>${person.name}</h2><p class="journal-quiet">No first impression has been written.</p></article>`;
      if (found.record.status === "skipped") return `<article class="journal-entry journal-literary"><h2>${person.name}</h2><p>You skipped this reflection.</p></article>`;
      const notes = relatedNotes(journal, (note) => note.linkType === "scene" && note.linkedObjectId === activity.hostScene);
      return `<article class="journal-entry journal-literary"><h2>${person.name}</h2>
        ${interpretation(found.record.originalAnswer)}
        ${evidenceList(found.record.originalEvidence)}
        ${questionReveal(activity, found.record)}
        ${forPrint ? "" : noteContinuation(notes)}
        ${pen("scene:" + activity.hostScene, "Write a note about " + person.name)}</article>`;
    }).join("");
    const henry = visibleNotes(journal).find((note) => note.linkType === "character" && note.linkedObjectId === "henry");
    return pageChrome(`<p class="journal-ornament" aria-hidden="true">✦</p><h1 class="journal-page-title">My First Impressions</h1>
      <p class="journal-lead">These are the first notes I wrote about the people I met.</p>${blocks}
      <article class="journal-entry journal-literary"><h2>Henry</h2>
      ${!forPrint && henry ? `<p class="journal-note-continue">${escapeHtml(henry.text)}</p>` : `<p class="journal-quiet">A note about Henry is optional.</p>`}
      ${pen("character:henry", "Write a note about Henry")}</article>`, "first-impressions");
  }

  function renderLines(journal, activities) {
    const blocks = BETWEEN_THE_LINES_IDS.map((id) => activityBlock(id, journal, activities, false)).join("");
    return pageChrome(`<p class="journal-ornament" aria-hidden="true">✦</p><h1 class="journal-page-title">Between the Lines</h1>
      <p class="journal-lead">What I made of the pages I have already read.</p>${blocks || "<p>No saved interpretations yet.</p>"}`, "between-the-lines");
  }

  function renderEvidence(journal, activities, forPrint) {
    const items = storedEvidence(activities, state(), reading());
    const attached = visibleNotes(journal).filter((note) => note.linkType === "quotation");
    if (!items.length && !attached.length) {
      return pageChrome(`<h1 class="journal-page-title">Words as Evidence</h1><p>No quotations have been saved yet.</p>`, "words-as-evidence");
    }
    const groups = {};
    items.forEach((item) => {
      groups[item.text] = groups[item.text] || [];
      groups[item.text].push(item);
    });
    const html = Object.entries(groups).map(([text, list]) => `<article class="journal-entry">
      <blockquote class="journal-evidence journal-dominant" lang="en"><p>${escapeHtml(text)}</p>${editionLabel(text)}</blockquote>
      ${list.map((item) => {
        const notes = attached.filter((note) => note.linkedObjectId === item.evidenceId);
        const found = Object.entries(activities.records || {}).find(([id]) => id === item.recordId);
        const answer = item.field === "laterEvidence" ? (found?.[1]?.laterAnswer || "") : (found?.[1]?.originalAnswer || "");
        return `<p class="journal-source-line">Used in Chapter ${escapeHtml(activityById(item.activityId)?.chapter || "")}${list.length > 1 ? " · a separate saved record" : ""}</p>
          ${answer ? `<p class="journal-companion">${escapeHtml(answer)}</p>` : ""}
          ${forPrint ? "" : noteContinuation(notes)}
          ${pen("quotation:" + item.evidenceId, "Write a note on this quotation")}`;
      }).join("")}
    </article>`).join("");
    const missing = attached.filter((note) => noteVisibility(note, state(), reading(), activities).reason === "missing-source");
    const missingHtml = forPrint ? "" : missing.map((note) => `<article class="journal-entry"><p>The linked passage is no longer available.</p><p class="journal-note-continue">${escapeHtml(note.text)}</p></article>`).join("");
    return pageChrome(`<p class="journal-ornament" aria-hidden="true">✦</p><h1 class="journal-page-title">Words as Evidence</h1>
      <p class="journal-lead">Sentences I kept from the book.</p>${html}${missingHtml}`, "words-as-evidence");
  }

  function renderPortrait(journal, activities) {
    const forms = documentedPortraitForms(state(), reading());
    if (!forms.length) {
      const covered = !sceneReached(state(), "c1-portrait-unveiled");
      return pageChrome(`<h1 class="journal-page-title">The Changing Portrait</h1>
        ${covered ? "<p>The portrait is still covered.</p>" : ""}
        <p>No portrait form is documented yet.</p>`, "changing-portrait");
    }
    const portraitSrc = (src) => src.startsWith("/") || src.startsWith("http") ? src : "/" + src;
    const figures = forms.length === 1
      ? `<figure class="journal-entry"><img class="journal-portrait" src="${escapeHtml(portraitSrc(forms[0].src))}" alt="${escapeHtml(forms[0].alt)}" /><figcaption>${escapeHtml(forms[0].alt)}</figcaption></figure>`
      : "";
    const compare = forms.length >= 2 ? `<div class="journal-entry"><div class="journal-facing">${forms.map((form) => `<figure><img class="journal-portrait" src="${escapeHtml(portraitSrc(form.src))}" alt="${escapeHtml(form.alt)}" /><figcaption>${escapeHtml(form.alt)}</figcaption></figure>`).join("")}</div></div>` : "";
    const b6 = visibleRecord("B6", activities, state(), reading());
    const b9 = visibleRecord("B9", activities, state(), reading());
    return pageChrome(`<p class="journal-ornament" aria-hidden="true">✦</p><h1 class="journal-page-title">The Changing Portrait</h1>
      <p class="journal-lead">The painted face and my notes about it remain separate.</p>
      ${figures}${compare}
      ${b6 && b6.record.status === "completed" ? `<article class="journal-entry journal-literary"><h2>What I saw</h2>${interpretation(b6.record.originalAnswer)}${evidenceList(b6.record.originalEvidence)}${questionReveal(activityById("B6"), b6.record)}</article>` : ""}
      ${b9 && b9.record.status === "completed" ? `<article class="journal-entry journal-literary"><h2>What society cannot see</h2>${interpretation(b9.record.originalAnswer)}${evidenceList(b9.record.originalEvidence)}${questionReveal(activityById("B9"), b9.record)}</article>` : ""}
      ${pen("portrait:" + forms[0].id, "Write a note about this portrait")}`, "changing-portrait");
  }

  function renderChoices() {
    const choices = state()?.choices || [];
    if (!choices.length) return pageChrome(`<h1 class="journal-page-title">Choices and Consequences</h1><p>No decisions are recorded yet.</p>`, "choices-and-consequences");
    const shown = storyConsequences(state(), reading());
    return pageChrome(`<p class="journal-ornament" aria-hidden="true">✦</p><h1 class="journal-page-title">Choices and Consequences</h1>
      <p class="journal-lead">The path I took through the story.</p>
      ${choices.map((choice) => `<article class="journal-entry journal-literary">
        <h2>Your decision</h2>
        <p class="journal-interpretation">${escapeHtml(choiceLabel(choice))}</p>
        <p class="journal-chapter-mark">The book's reflection</p>
        <p class="journal-author-voice" lang="en">${escapeHtml(choiceReflection(choice))}</p>
      </article>`).join("")}
      <article class="journal-entry"><h2>What the story has shown</h2>
        ${shown.length ? shown.map((item) => `<p lang="en">${escapeHtml(item)}</p>`).join("") : "<p>This consequence cannot yet be determined safely.</p>"}
      </article>
      <article class="journal-entry"><p class="journal-quiet">A private note stays out of print unless I choose to include it.</p>
        ${pen("scene:" + state().sceneId, "Write a note")}
      </article>`, "choices-and-consequences");
  }

  function latest(record) {
    if (!record.laterAnswer) return interpretation(record.originalAnswer) + evidenceList(record.originalEvidence);
    return '<p>Latest answer</p>' + interpretation(record.laterAnswer) + evidenceList(record.laterEvidence) +
      (record.changeReason ? '<p class="journal-stored-reason">The reason I wrote: ' + escapeHtml(record.changeReason) + '</p>' : '') +
      '<p>Original answer</p>' + interpretation(record.originalAnswer) + evidenceList(record.originalEvidence);
  }

  function comparisonColumn(record, title) {
    if (!record) return `<div><p class="journal-quiet">${title === "first" ? "No first interpretation is saved yet." : "No later interpretation is saved yet."}</p></div>`;
    if (title === "later") return '<div><p class="journal-later-mark">My later interpretation</p>' + latest(record) + '</div>';
    const answer = record.originalAnswer;
    const evidence = record.originalEvidence;
    return `<div>
      <p class="journal-later-mark">${title === "first" ? "My first interpretation" : "My later interpretation"}</p>
      ${answer ? interpretation(answer) : "<p class=\"journal-quiet\">No interpretation text is stored.</p>"}
      ${evidence && evidence.length ? evidenceList(evidence) : "<p class=\"journal-quiet\">No evidence is stored for this interpretation.</p>"}
    </div>`;
  }

  function renderMind(activities) {
    const body = JOURNAL_LINKS.map((link) => {
      const result = comparisonState(link.from, link.to, activities, state(), reading());
      if (result.kind === "empty") return "";
      const left = result.first?.record;
      const right = result.later?.record;
      let heading = "A later view is not required.";
      if (result.kind === "changed") heading = "What I reconsidered";
      if (result.kind === "unchanged") heading = "My view stayed the same";
      if (result.kind === "incompatible") heading = "The earlier reflection belongs to a different story path.";
      if (result.kind === "only-first") heading = "Only the first interpretation is saved.";
      if (result.kind === "only-later") heading = "Only the later interpretation is saved.";
      if (result.kind === "neutral") heading = "Two interpretations are shown. No change of mind is recorded.";
      if (result.kind === "hidden-mode") heading = "A saved interpretation is hidden.";
      if (result.kind === "revised") heading = "I revised my later answer.";
      return `<section class="journal-entry journal-literary" data-link="${link.from}-${link.to}"><h2>${escapeHtml(link.literaryTitle)}</h2><p>${heading}</p>
        <div class="journal-facing">
          ${result.kind === "incompatible" ? `<div><p>The earlier text is not used.</p></div>` : comparisonColumn(left, "first")}
          ${result.kind === "hidden-mode" ? "<p>Your answer is saved. It is hidden in this reading mode.</p>" : comparisonColumn(right, "later")}
        </div>

      </section>`;
    }).join("") || "<p>No comparison is available yet.</p>";
    return pageChrome(`<p class="journal-ornament" aria-hidden="true">✦</p><h1 class="journal-page-title">Changing My Mind</h1>
      <p class="journal-lead">Two pages of the same reading, set side by side.</p>${body}`, "changing-my-mind");
  }

  function linkLabel(note) {
    const map = {
      scene: "This scene",
      chapter: "This chapter",
      reading: "This reading",
      character: "A character",
      quotation: "A saved quotation",
      portrait: "A portrait"
    };
    return map[note.linkType] || "No link";
  }

  function notePlace(note) {
    return sceneTitle(note.storyContext?.sceneId) || "This reading";
  }

  function printNoteLabel(note) {
    const preview = String(note.text || "").replace(/\s+/g, " ").trim().slice(0, 56);
    const date = String(note.updatedAt || "").slice(0, 10);
    return notePlace(note) + " · " + date + " · " + preview;
  }

  function renderNotes(journal) {
    if (journal == null) {
      return pageChrome(`<h1 class="journal-page-title">My Personal Notes</h1>
        <p>This journal could not be opened safely. Stored notes were not replaced with an empty journal.</p>`, "personal-notes");
    }
    const notes = notesForReading(journal);
    const visible = notes.filter((note) => noteVisibility(note, state(), reading(), loadActivities().store).show);
    const hidden = notes.filter((note) => !noteVisibility(note, state(), reading(), loadActivities().store).show);
    return pageChrome(`<p class="journal-ornament" aria-hidden="true">✦</p><h1 class="journal-page-title">My Personal Notes</h1>
      <p class="journal-lead">Pages I wrote for myself.</p>
      <p class="journal-quiet">Notes stay in this browser. Anyone using this browser profile may open them. Local storage is not a locked vault.</p>
      ${pen("reading:" + (readingIdFor(state()) || ""), "Write a new note")}
      ${visible.length ? visible.map((note) => {
        const visibility = noteVisibility(note, state(), reading(), loadActivities().store);
        return `<article class="journal-entry" data-note="${escapeHtml(note.id)}">
        <p class="journal-chapter-mark">${visibility.reason === "own-text" ? "Personal note" : escapeHtml(notePlace(note)) + " · " + escapeHtml(linkLabel(note))}</p>
        <p class="journal-interpretation">${escapeHtml(note.text)}</p>
        ${visibility.reason === "missing-source" ? "<p>The linked passage is no longer available.</p>" : ""}
        ${visibility.reason === "unavailable-portrait" ? "<p>The linked portrait is not shown in this reading place.</p>" : ""}
        <div class="journal-note-tools no-print">
          <button class="journal-pen" type="button" data-edit="${escapeHtml(note.id)}" aria-label="Edit this note"><span class="journal-pen-mark" aria-hidden="true">✎</span><span>Edit</span></button>
          <button class="journal-quiet-btn" type="button" data-delete="${escapeHtml(note.id)}">Delete</button>
          <button class="journal-quiet-btn" type="button" data-copy="${escapeHtml(note.id)}">Copy text</button>
        </div>
      </article>`;
      }).join("") : "<p>No personal notes yet.</p>"}
      ${hidden.length ? `<p class="journal-note-hidden">A later note is kept, but it is not shown in this earlier reading place.</p>` : ""}`, "personal-notes");
  }

  function renderFinal(journal, activities) {
    if (!finalReflectionAvailable(state(), reading())) {
      return pageChrome(`<h1 class="journal-page-title">My Final Reflection</h1><p>This part opens when the story is finished.</p>`, "final-reflection");
    }
    const b12 = visibleRecord("B12", activities, state(), reading());
    const judgment = visibleNotes(journal).find((note) => note.linkType === "reading");
    return pageChrome(`<p class="journal-ornament" aria-hidden="true">✦</p><h1 class="journal-page-title">My Final Reflection</h1>
      <p class="journal-lead">The last page of this reading.</p>
      ${b12 && b12.record.status === "completed" ? `<article class="journal-entry journal-literary"><h2>How I see Dorian now</h2>${latest(b12.record)}${questionReveal(activityById("B12"), b12.record)}</article>` : "<p>No final reflection is saved yet.</p>"}
      <article class="journal-entry journal-literary"><h2>What I make of this book</h2>
        <p>What do you make of this book, after the ending you read?</p>
        ${judgment ? `<p class="journal-note-continue">${escapeHtml(judgment.text)}</p>` : `<p class="journal-quiet">A personal judgment is optional.</p>`}
        ${pen("reading:" + readingIdFor(state()), "Write a voluntary judgment")}</article>`, "final-reflection");
  }

  function renderSection(sectionId, journal, activities, forPrint) {
    const map = {
      "first-impressions": () => renderFirst(journal, activities, forPrint),
      "between-the-lines": () => renderLines(journal, activities),
      "words-as-evidence": () => renderEvidence(journal, activities, forPrint),
      "changing-portrait": () => renderPortrait(journal, activities),
      "choices-and-consequences": () => renderChoices(),
      "changing-my-mind": () => renderMind(activities),
      "personal-notes": () => renderNotes(journal),
      "final-reflection": () => renderFinal(journal, activities)
    };
    return map[sectionId] ? map[sectionId]() : renderTitle();
  }

  function sectionNav(sectionId) {
    return `<nav class="journal-bookmarks no-print" aria-label="Journal sections">${JOURNAL_SECTIONS.map((item) => `<button type="button" data-section="${item.id}" ${sectionId === item.id ? 'aria-current="page"' : ""}>${escapeHtml(item.title)}</button>`).join("")}</nav>`;
  }

  function rescuePanel(loaded) {
    if (loaded.store) {
      return journalStore.coordination === "no-lock"
        ? '<p class="journal-warning" role="status">Read only. This browser cannot save notes safely. Copy your text before leaving.</p>' : "";
    }
    const data = journalStore.rescue?.();
    return `<aside class="journal-warning no-print" role="alert">
      <p>This journal could not be opened safely. Saving and printing are blocked.</p>
      ${data ? `<p>You can download the stored versions for recovery. The file may contain private notes and drafts from all readings in this browser profile. Keep it private. The book cannot import this file.</p>
        <button type="button" class="button button-secondary" data-rescue-journal>Download private recovery file</button>` : "<p>Storage is unavailable. Check your browser settings and try again.</p>"}
      ${data?.canConfirm && journalStore.coordination === "web-locks" ? `<button type="button" class="button button-secondary" data-confirm-journal>Verify the matching stored version</button>` : ""}
      <p role="status" data-recovery-status></p></aside>`;
  }

  function bindRescue(root) {
    const data = journalStore.rescue?.();
    const status = root.querySelector("[data-recovery-status]");
    root.querySelector("[data-rescue-journal]")?.addEventListener("click", () => {
      if (!data || JSON.stringify(data) !== JSON.stringify(journalStore.rescue()) || !window.confirm("This file may include private notes from all readings on this profile. Download it only to your own device. Continue?")) return;
      const link = document.createElement("a");
      const bytes = JSON.stringify({ format: "journal-recovery", version: 1, ...data }, null, 2);
      link.href = URL.createObjectURL(new Blob([bytes], { type: "application/json" }));
      link.download = "private-journal-recovery.json";
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      status.textContent = "Download requested. Check that the private file was saved.";
    });
    root.querySelector("[data-confirm-journal]")?.addEventListener("click", async () => {
      if (!window.confirm("Save a private recovery file first. Keep the matching version currently in the journal and clear the interrupted save?")) return;
      const result = await journalStore.confirmRecovery(data);
      if (!result.ok) { status.textContent = "The journal could not be verified. Keep the recovery file."; return; }
      announce("The stored version was verified.");
      options.onSaved?.();
    });
  }

  function renderPage(root, sectionId) {
    const current = state();
    if (!current || !readingIdFor(current)) {
      root.innerHTML = `<section class="journal-page"><article class="journal-book"><h1>The Reader's Journal</h1><p>This journal cannot be opened safely for this reading.</p></article></section>`;
      return;
    }
    const activitiesLoaded = loadActivities();
    const journalLoaded = loadJournal();
    const journal = journalLoaded.kind === "ok" || journalLoaded.kind === "empty" ? journalLoaded.store : null;
    const body = !activitiesLoaded.store
      ? '<article class="journal-book"><h1>The Reader’s Journal</h1><p>This reflection could not be read safely.</p></article>'
      : sectionId
      ? `<div class="journal-layout">${sectionNav(sectionId)}<article class="journal-book">${renderSection(sectionId, journal, activitiesLoaded.store, false)}</article></div>`
      : renderTitle();
    root.innerHTML = `<section class="journal-page" aria-label="The Reader's Journal">
      <div class="journal-toolbar no-print">
        <button class="button button-secondary" type="button" data-journal-return>Return to reading</button>
        <button class="button button-secondary" type="button" data-open-print ${journal && activitiesLoaded.store ? "" : "disabled"}>Print</button>
      </div>
      <button type="button" class="journal-quiet-btn no-print" data-clear-private>Delete all private texts</button>
      ${journalStore.readRaw(journalStore.eraseKey).raw ? '<button data-finish-delete>Finish interrupted note deletion</button>' : ""}
      ${activitiesLoaded.pending != null ? '<section><p>A reflection save was interrupted. The download may include private answers from all readings.</p><button data-download-pending>Download private backup</button><button data-recover-reflections>Check the interrupted save</button><p class="reflection-status" role="status"></p></section>' : ""}
      ${rescuePanel(journalLoaded)}
      ${body}
      <div id="journal-print-root" class="journal-print-sheet"></div>
    </section>`;
    bindPage(root, journalLoaded);
    if (activitiesLoaded.pending != null) bindInterrupted(root, activityStore, activitiesLoaded, () => options.onSaved?.());
    root.querySelector("[data-clear-private]").onclick = () => {
      let expected;
      try { expected = journalStore.privateSnapshot(activityStore); }
      catch { return announce("Storage unavailable. No deletion confirmed."); }
      const dialog = document.querySelector("#clear-private");
      dialog.showModal();
      dialog.querySelector("[data-erase]").onclick = async () => {
        dialog.close();
        const result = await journalStore.eraseAll(activityStore, expected);
        if (result.ok) location.reload();
        else {
          options.onSaved?.();
          announce("Deletion not verified. Check other tabs and retry.");
        }
      };
      dialog.onclose = () => { dialog.querySelector("[data-erase]").onclick = null; };
    };
    const finish = root.querySelector("[data-finish-delete]");
    if (finish) finish.onclick = async () => {
      if (!window.confirm("Finish removing the previously selected note and deleted drafts?")) return;
      const result = await journalStore.coordinate(() => journalStore.scrub(JSON.parse(journalStore.readRaw(journalStore.eraseKey).raw).id, null, true));
      if (result.ok) location.reload();
      else announce("Deletion incomplete. Keep the stored data for review.");
    };
    if (!journal) bindRescue(root);
  }

  function fillLinkDetail() {
    const type = dialogs.quickLink?.value;
    const box = dialogs.quickDetail;
    if (!box) return;
    const activities = loadActivities();
    if (type === "character") {
      box.innerHTML = `<label for="quick-character">Character</label><select id="quick-character">
        <option value="dorian">Dorian</option><option value="sibyl">Sibyl</option>
        <option value="basil">Basil</option><option value="henry">Henry</option></select>`;
    } else if (type === "quotation") {
      const items = activities.store ? storedEvidence(activities.store, state(), reading()) : [];
      box.innerHTML = items.length
        ? `<label for="quick-quotation">Saved quotation</label><select id="quick-quotation">${items.map((item) => `<option value="${escapeHtml(item.evidenceId)}">${escapeHtml(item.text)}</option>`).join("")}</select>`
        : `<p>No saved quotation is available in this reading place.</p>`;
    } else if (type === "portrait") {
      const forms = documentedPortraitForms(state(), reading());
      box.innerHTML = forms.length
        ? `<label for="quick-portrait">Documented portrait</label><select id="quick-portrait">${forms.map((form) => `<option value="${form.id}">${escapeHtml(form.alt)}</option>`).join("")}</select>`
        : `<p>No documented portrait is available in this reading place.</p>`;
    } else box.innerHTML = "";
  }

  function currentLink() {
    const choice = dialogs.quickLink?.value;
    if (choice === "none" || choice === "reading") return { linkType: "reading", linkedObjectId: readingIdFor(state()) };
    if (choice === "chapter") return { linkType: "chapter", linkedObjectId: state().activeChapterId };
    if (choice === "character") return { linkType: "character", linkedObjectId: document.querySelector("#quick-character")?.value || "henry" };
    if (choice === "quotation") return { linkType: "quotation", linkedObjectId: document.querySelector("#quick-quotation")?.value || "" };
    if (choice === "portrait") return { linkType: "portrait", linkedObjectId: document.querySelector("#quick-portrait")?.value || "" };
    return { linkType: "scene", linkedObjectId: state().sceneId };
  }

  function openQuick(link, existing, relinkOnly) {
    if (!state() || !readingIdFor(state())) {
      announce("This journal cannot be opened safely for this reading.");
      return;
    }
    if (document.querySelector("dialog[open]") && document.querySelector("dialog[open]") !== dialogs.quick) {
      document.querySelector("dialog[open]").close();
    }
    view.lastFocus = document.activeElement;
    view.editingNote = existing || null;
    view.relinkOnly = Boolean(relinkOnly);
    view.draftNoteId = existing?.id || ("note-" + (globalThis.crypto?.randomUUID?.() || Date.now()));
    const opened = loadJournal();
    if (existing && JSON.stringify(opened.store?.notes[existing.id]) !== JSON.stringify(existing)) {
      announce(storageMessage({ reason: "stale" }));
      options.onSaved?.();
      return;
    }
    view.expectedStore = opened.store;
    journalStore.beginEditing?.(view.expectedStore);
    view.expectedRevision = opened.kind === "ok" || opened.kind === "empty" ? opened.store.revision : null;
    if (dialogs.quickText) {
      dialogs.quickText.value = existing?.text || "";
      dialogs.quickText.readOnly = Boolean(relinkOnly);
    }
    if (dialogs.quickStatus) dialogs.quickStatus.textContent = !opened.store ? storageMessage({ reason: opened.kind })
      : journalStore.coordination === "no-lock" ? storageMessage({ reason: "no-lock" }) : "";
    if (dialogs.quickContext) dialogs.quickContext.textContent = "Current place: " + sceneTitle(state().sceneId);
    if (link) {
      const type = link.split(":")[0];
      if (dialogs.quickLink) dialogs.quickLink.value = ["scene", "chapter", "reading", "character", "quotation", "portrait"].includes(type) ? type : "scene";
    } else if (dialogs.quickLink) {
      dialogs.quickLink.value = "scene";
    }
    fillLinkDetail();
    const rest = (link || "").split(":").slice(1).join(":");
    if (document.querySelector("#quick-character") && rest) document.querySelector("#quick-character").value = rest;
    if (document.querySelector("#quick-quotation") && rest) document.querySelector("#quick-quotation").value = rest;
    if (document.querySelector("#quick-portrait") && rest) document.querySelector("#quick-portrait").value = rest;
    view.initialText = dialogs.quickText?.value ?? "";
    view.initialLink = JSON.stringify(currentLink());
    dialogs.quick?.showModal();
    dialogs.quickText?.focus();
  }

  function buildNote(text, existing) {
    const link = currentLink();
    const now = new Date().toISOString();
    return {
      schemaVersion: 1,
      id: existing?.id || view.draftNoteId,
      readingId: readingIdFor(state()),
      text,
      linkType: link.linkType,
      linkedObjectId: link.linkedObjectId,
      storyContext: currentStoryContext(state(), reading()),
      createdAt: existing?.createdAt || now,
      updatedAt: now,
      revision: (existing?.revision || 0) + 1,
      status: "saved",
      privacy: "private",
      exportSelected: false
    };
  }

  function dirtyQuick() {
    return dialogs.quick?.open && (view.saving || dialogs.quickText?.value !== view.initialText ||
      JSON.stringify(currentLink()) !== view.initialLink);
  }

  function canCloseQuick() {
    if (view.saving) {
      dialogs.quickStatus.textContent = "Saving is still pending. Copy your text before leaving.";
      return false;
    }
    return !dirtyQuick() || window.confirm("Discard your unsaved changes to this note? Copy the text first if you need it.");
  }

  async function saveQuick() {
    if (view.saving) return;
    const text = dialogs.quickText?.value ?? "";
    if (!text.trim()) {
      if (dialogs.quickStatus) dialogs.quickStatus.textContent = "Write a note before you save.";
      return;
    }
    const loaded = loadJournal();
    if (!loaded.store || view.expectedRevision == null) {
      const message = storageMessage({ reason: loaded.kind });
      if (dialogs.quickStatus) dialogs.quickStatus.textContent = message;
      announce(message);
      return;
    }
    const link = currentLink();
    if (link.linkType === "portrait" && !portraitNoteAllowed(state(), link.linkedObjectId, reading())) {
      if (dialogs.quickStatus) dialogs.quickStatus.textContent = "This portrait form is not available in this reading place.";
      return;
    }
    if (link.linkType === "quotation" && !link.linkedObjectId) {
      if (dialogs.quickStatus) dialogs.quickStatus.textContent = "No saved quotation is available in this reading place.";
      return;
    }
    const note = buildNote(text, view.editingNote);
    view.saving = true;
    dialogs.quickSave.disabled = true;
    dialogs.quickStatus.textContent = "Saving…";
    const result = await saveJournalNote(journalStore, note, view.expectedRevision, view.expectedStore);
    view.saving = false;
    dialogs.quickSave.disabled = false;
    if (!result.ok) {
      const message = storageMessage(result);
      if (dialogs.quickStatus) dialogs.quickStatus.textContent = message;
      announce(message);
      return;
    }
    view.expectedStore = result.store;
    journalStore.beginEditing?.(view.expectedStore);
    view.expectedRevision = result.store.revision;
    view.editingNote = note;
    view.initialText = text;
    view.initialLink = JSON.stringify(link);
    if (dirtyQuick()) {
      dialogs.quickStatus.textContent = "The earlier version was saved. Save your newer changes or copy them before leaving.";
      return;
    }
    if (dialogs.quickText) dialogs.quickText.readOnly = false;
    dialogs.quick?.close();
    announce("Note saved.");
    view.lastFocus?.focus?.();
    options.onSaved?.();
  }

  async function saveExisting(id, patch) {
    const loaded = loadJournal();
    if (loaded.kind !== "ok" && loaded.kind !== "empty") {
      announce("This note could not be saved safely.");
      return false;
    }
    const current = loaded.store.notes[id];
    if (!current || loaded.store.revision !== view.deleteRevision) {
      announce(storageMessage({ reason: "stale" }));
      return false;
    }
    const note = {
      ...current,
      ...patch,
      storyContext: current.storyContext,
      updatedAt: new Date().toISOString(),
      revision: (current.revision || 1) + 1,
      schemaVersion: 1,
      privacy: "private",
      exportSelected: false,
      status: patch.status || current.status || "saved"
    };
    const result = await saveJournalNote(journalStore, note, loaded.store.revision, view.deleteStore);
    if (!result.ok) {
      announce(storageMessage(result));
      return false;
    }
    return true;
  }

  function selectedPrintHtml(journal, activities) {
    const sel = view.printSelection;
    let html = "<h1>The Reader's Journal</h1><p>Reflections in the Mirror</p>";
    // Only the explicit selection below may include personal notes.
    if (sel.interpretations) html += renderFirst(null, activities, true) + renderLines(null, activities);
    if (sel.evidence) html += renderEvidence(null, activities, true);
    if (sel.comparison) html += renderMind(activities);
    if (sel.portraits) html += renderPortrait(null, activities);
    if (sel.decisions) html += renderChoices();
    if (sel.final) html += renderFinal(null, activities);
    notesForReading(journal).forEach((note) => {
      if (sel.notes[note.id] === true && noteVisibility(note, state(), reading(), activities).show) {
        html += `<p>Your note: ${escapeHtml(note.text)}</p>`;
      }
    });
    return String(html)
      .replace(/<button[\s\S]*?<\/button>/g, "")
      .replace(/<details[\s\S]*?<\/details>/g, (block) => {
        const question = /<p lang="en">([\s\S]*?)<\/p>/.exec(block);
        return question ? `<p class="journal-print-question" lang="en">${question[1]}</p>` : "";
      });
  }

  function clearPrint() {
    view.printSelection = null;
    view.printSource = null;
    dialogs.printPreview?.replaceChildren();
    dialogs.printOptions?.replaceChildren();
    document.querySelector("#journal-print-root")?.replaceChildren();
  }

  function printSource(journal, activities) {
    return JSON.stringify([journal, activities, state(), reading()]);
  }

  function updatePrintPreview() {
    const journalLoaded = loadJournal();
    const activitiesLoaded = loadActivities();
    const journal = journalLoaded.store;
    if (!journal || !activitiesLoaded.store || !view.printSelection ||
        printSource(journal, activitiesLoaded.store) !== view.printSource) {
      clearPrint();
      dialogs.print?.close();
      announce("The journal changed. Review your selection again before printing.");
      return false;
    }
    const html = selectedPrintHtml(journal, activitiesLoaded.store);
    if (dialogs.printPreview) dialogs.printPreview.innerHTML = html;
    const printRoot = document.querySelector("#journal-print-root");
    if (printRoot) printRoot.innerHTML = html;
    return true;
  }

  function openPrint() {
    const journalLoaded = loadJournal();
    if (journalLoaded.kind !== "ok" && journalLoaded.kind !== "empty") {
      announce("This journal could not be opened safely. Stored notes were not replaced with an empty journal.");
      return;
    }
    view.printSource = printSource(journalLoaded.store, loadActivities().store);
    view.printSelection = {
      interpretations: true, evidence: true, comparison: true, portraits: true, decisions: true, final: true, notes: Object.create(null)
    };
    const printable = visibleNotes(journalLoaded.store);
    printable.forEach((note) => { view.printSelection.notes[note.id] = false; });
    if (dialogs.printOptions) {
      dialogs.printOptions.innerHTML = [
        ["interpretations", "Interpretations"],
        ["evidence", "Evidence"],
        ["comparison", "Opinion comparisons"],
        ["portraits", "Documented portraits"],
        ["decisions", "Story decisions"],
        ["final", "Final reflection"]
      ].map(([key, label]) => `<label><input type="checkbox" data-print="${key}" checked /> ${label}</label>`).join("")
        + printable.map((note) => `<label><input type="checkbox" data-print-note="${escapeHtml(note.id)}" /> ${escapeHtml(printNoteLabel(note))}</label>`).join("");
      dialogs.printOptions.onchange = () => {
        dialogs.printOptions.querySelectorAll("[data-print]").forEach((input) => { view.printSelection[input.dataset.print] = input.checked; });
        dialogs.printOptions.querySelectorAll("[data-print-note]").forEach((input) => { view.printSelection.notes[input.dataset.printNote] = input.checked; });
        updatePrintPreview();
      };
    }
    if (!updatePrintPreview()) return;
    view.lastFocus = document.activeElement;
    dialogs.print?.showModal();
  }

  function bindPage(root, journalLoaded) {
    root.querySelectorAll("[data-section]").forEach((button) => {
      button.onclick = () => { window.location.hash = journalHash(button.dataset.section); };
    });
    root.querySelectorAll("[data-open-section]").forEach((button) => {
      button.onclick = () => { window.location.hash = journalHash(button.dataset.openSection); };
    });
    root.querySelectorAll("[data-journal-return]").forEach((button) => {
      button.onclick = () => onReturn();
    });
    root.querySelector("[data-open-print]")?.addEventListener("click", openPrint);
    root.querySelectorAll("[data-new-note]").forEach((button) => {
      button.onclick = () => openQuick(button.dataset.newNote);
    });
    root.querySelectorAll("[data-edit]").forEach((button) => {
      button.onclick = () => {
        const note = journalLoaded.store?.notes?.[button.dataset.edit];
        if (note) openQuick(note.linkType + ":" + note.linkedObjectId, note);
      };
    });
    root.querySelectorAll("[data-copy]").forEach((button) => {
      button.onclick = async () => {
        const note = journalLoaded.store?.notes?.[button.dataset.copy];
        try {
          await navigator.clipboard.writeText(note.text);
          announce("Note text copied.");
        } catch {
          announce("The note text could not be copied.");
        }
      };
    });
    root.querySelectorAll("[data-delete]").forEach((button) => {
      button.onclick = () => {
        view.pendingDelete = button.dataset.delete;
        view.deleteStore = journalLoaded.store;
        journalStore.beginEditing?.(view.deleteStore);
        view.deleteRevision = journalLoaded.store?.revision;
        view.lastFocus = button;
        dialogs.confirm?.showModal();
      };
    });
  }

  function bindDialogs() {
    const legacy = journalStore.read().store;
    if (legacy && Object.values(legacy.notes).some(n => n.status === "deleted" && (n.text || Object.hasOwn(legacy.drafts, n.id)))) {
      journalStore.coordinate(() => journalStore.scrub(null, legacy)).then(result => {
        if (!result.ok) announce("Older deleted notes could not be cleared. Check journal storage.");
        options.onSaved?.();
      });
    }
    if (dialogs.quickLink) dialogs.quickLink.onchange = fillLinkDetail;
    if (dialogs.quickSave) dialogs.quickSave.onclick = saveQuick;
    dialogs.quick?.addEventListener("cancel", event => {
      if (!canCloseQuick()) event.preventDefault();
    });
    window.addEventListener("beforeunload", event => {
      if (dirtyQuick()) { event.preventDefault(); event.returnValue = true; }
    });
    dialogs.print?.addEventListener("close", clearPrint);
    // Browser printing (including Ctrl+P) can bypass the dialog button.
    window.addEventListener("beforeprint", () => {
      if (dialogs.print?.open) updatePrintPreview();
      else clearPrint();
    });
    window.addEventListener("pageshow", event => { if (event.persisted) location.reload(); });
    window.addEventListener("storage", event => {
      if (event.key === journalStore.allKey || event.key === journalStore.eraseKey) {
        clearPrint();
        dialogs.print?.close();
        if (event.key === journalStore.allKey || view.editingNote?.id === JSON.parse(event.newValue || event.oldValue || "{}")?.id) {
          if (dialogs.quickText) dialogs.quickText.value = "";
          dialogs.quick?.close();
          if (!event.newValue) location.reload();
        }
        options.onSaved?.();
        return;
      }
      if (dialogs.print?.open) updatePrintPreview();
      if (![null, journalStore.key, journalStore.pendingKey, journalStore.mirrorKey].includes(event.key)) return;
      if (dialogs.quick?.open && !view.saving) {
        const latest = loadJournal();
        if (!latest.store || JSON.stringify(latest.store) !== JSON.stringify(view.expectedStore)) {
          dialogs.quickStatus.textContent = storageMessage({ reason: latest.store ? "stale" : latest.kind });
        }
      }
      if (!dialogs.quick?.open && !dialogs.confirm?.open && !dialogs.print?.open) options.onSaved?.();
    });
    if (dialogs.quickCancel) dialogs.quickCancel.onclick = () => {
      if (!canCloseQuick()) return;
      if (dialogs.quickText) dialogs.quickText.readOnly = false;
      dialogs.quick?.close();
    };
    if (dialogs.quickCopy) dialogs.quickCopy.onclick = async () => {
      try {
        await navigator.clipboard.writeText(dialogs.quickText.value);
        if (dialogs.quickStatus) dialogs.quickStatus.textContent = "Text copied.";
      } catch {
        if (dialogs.quickStatus) dialogs.quickStatus.textContent = "The text could not be copied.";
      }
    };
    if (dialogs.confirmYes) dialogs.confirmYes.onclick = async () => {
      if (await saveExisting(view.pendingDelete, { status: "deleted" })) {
        if (dialogs.quickText) dialogs.quickText.value = "";
        view.editingNote = view.deleteStore = view.expectedStore = null;
        clearPrint();
      }
      dialogs.confirm?.close();
      options.onSaved?.();
    };
    if (dialogs.confirmNo) dialogs.confirmNo.onclick = () => dialogs.confirm?.close();
    if (dialogs.printGo) dialogs.printGo.onclick = () => { if (updatePrintPreview()) window.print(); };
    if (dialogs.printCancel) dialogs.printCancel.onclick = () => { view.printSelection = null; dialogs.print?.close(); };
    [dialogs.quick, dialogs.print, dialogs.confirm].forEach((dialog) => {
      dialog?.addEventListener("close", () => view.lastFocus?.focus?.());
    });
  }

  return { renderPage, openQuick, canCloseQuick, openPrint, bindDialogs, journalStore, activityStore, view };
}
