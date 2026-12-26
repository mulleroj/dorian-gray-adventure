import {
  activitiesForScene,
  activityIsDocumented as activityIsAvailable,
  availableEvidence, evidenceForRecord, editionLabel,
  availableImage,
  documentedVoice as availableVoice,
  contextKeyFor,
  evidenceRuleFor,
  otherContextRecords,
  documentedPriorRecord as priorRecord,
  recordForCurrentReading,
  readingPrompt as promptFor,
  readingIdFor,
  recordIdFor,
  stepsFor
} from "./reading-activity-engine.js";
import {
  completeRecordCoordinated,
  createActivityStore,
  saveDraftCoordinated,
  skipRecordCoordinated,
  writeSupportCoordinated
} from "./reading-activity-store.js";
import { READING_ACTIVITY_STORAGE } from "./reading-activity-data.js";
import { mountStudentExport } from "./classroom/student-export-ui.js";

let pendingPanel = null;
function warnOnLeave(event) {
  event.preventDefault();
  event.returnValue = "";
}

function protect(panel) {
  pendingPanel = panel;
  if (panel) window.addEventListener("beforeunload", warnOnLeave);
  else window.removeEventListener("beforeunload", warnOnLeave);
}

export function canLeaveReflections() {
  if (!pendingPanel) return true;
  pendingPanel.querySelector(".reflection-status")?.focus();
  return false;
}

function downloadCopy(value, name, status) {
  try {
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([value], { type: "text/plain;charset=utf-8" }));
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    status.textContent = "Check your downloaded copy before leaving this page.";
  } catch {
    status.textContent = "Download unavailable. Keep this page open and copy your words by hand.";
  }
}

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

function branchState(state) {
  return {
    sibylOutcome: state.storyFacts?.sibylOutcome ?? null,
    basilOutcome: state.storyFacts?.basilOutcome ?? null,
    chapterSixOutcome: state.storyFacts?.chapterSixOutcome ?? null,
    portraitStageUnlock: state.storyFacts?.portraitStageUnlock ?? null
  };
}

function statusOf(record, draft) {
  if (record?.status === "skipped") return "skipped";
  if (record?.status === "completed") return "completed";
  if (draft && ((draft.answer && draft.answer.trim()) || (draft.evidence && draft.evidence.length))) return "draft";
  return "unopened";
}

export function bindInterrupted(root, storeApi, loaded, refresh) {
  const section = root.querySelector("[data-recover-reflections]").parentElement;
  const status = section.querySelector(".reflection-status");
  section.querySelector("[data-download-pending]").onclick = () => {
    if (storeApi.read().pending !== loaded.pending) return refresh();
    downloadCopy(JSON.stringify({ current: loaded.raw, pending: loaded.pending }), "private-reflections.json", status);
  };
  const button = section.querySelector("[data-recover-reflections]");
  if (storeApi.coordination === "read-only") return button.remove();
  button.onclick = async () => {
    const result = await storeApi.verifyPending(loaded.pending);
    if (result.ok) return refresh();
    if (result.reason !== "before") {
      status.textContent = "The save could not be verified safely. Download a private backup. Keep both versions for review.";
      return;
    }
    status.textContent = "Your previous version is intact. Download the interrupted text first if you need it.";
    button.hidden = true;
    if (result.text) {
      const copy = document.createElement("button");
      copy.textContent = "Download interrupted text";
      copy.onclick = () => {
        if (storeApi.read().pending !== loaded.pending) return refresh();
        downloadCopy(result.text, "private-draft.txt", status);
      };
      section.append(copy);
    }
    const resume = document.createElement("button");
    resume.textContent = "Keep previous version and discard interrupted save";
    resume.onclick = async () => {
      if (!window.confirm("Discard the interrupted change and keep the last saved version?")) return;
      if ((await storeApi.verifyPending(loaded.pending, true)).ok) refresh();
      else status.textContent = "Storage changed. Reload and check again.";
    };
    section.append(resume);
  };
}

export function mountReadingActivities(root, options) {
  if (!root) return;
  const storeApi = options.store ?? createActivityStore({ key: options.storageKey ?? READING_ACTIVITY_STORAGE.playerKey, storage: options.storage });
  const state = options.state;
  const reading = { skipSensitive: options.skipSensitive === true, warningPending: options.warningPending === true };
  const loaded = storeApi.read();
  storeApi.beginEditing?.();
  const readOnly = storeApi.coordination === "read-only";
  if (loaded.kind === "damaged" || loaded.kind === "unavailable") {
    root.innerHTML = `<section class="reflection-panel" lang="en"><h2>A moment of reflection</h2><p role="status">The saved reflection could not be read safely. The story can continue. The damaged record was kept and was not replaced.</p>${loaded.kind === "damaged" ? `<button type="button" class="button button-secondary" data-recover-reflections>Keep the unreadable copy and start a new reflection store</button><p class="reflection-status" role="status" aria-live="polite"></p>` : ""}</section>`;
    if (loaded.pending != null) {
      root.querySelector("section").innerHTML = `<h2>A moment of reflection</h2>
        <p>A previous save could not be verified. No answer will be replaced automatically. Your backup may contain private reflections from other readings in this browser. You can read the file but cannot import it into the book.</p>
        <button type="button" class="button" data-download-pending>Download private backup</button>
        <button type="button" class="button" data-recover-reflections>Check the interrupted save</button>
        <p class="reflection-status" role="status"></p>`;
      return bindInterrupted(root, storeApi, loaded, () => options.onChange?.());
    }
    if (readOnly) root.querySelector("[data-recover-reflections]")?.remove();
    root.querySelector("[data-recover-reflections]")?.addEventListener("click", async () => {
      const result = await storeApi.recoverDamaged?.(loaded.raw);
      const status = root.querySelector(".reflection-status");
      if (!result?.ok) {
        if (status) status.textContent = "The save could not be verified safely. Download a private backup. Keep both versions for review.";
        return;
      }
      options.onChange?.();
    });
    return;
  }
  const store = loaded.store;
  const activities = activitiesForScene(state.sceneId).filter((activity) => activityIsAvailable(activity, state, reading));
  root.innerHTML = activities.map((activity) => panelMarkup(activity, state, reading, store)).join("");
  if (options.notice) {
    root.querySelectorAll(".reflection-status").forEach((node) => { node.textContent = options.notice; });
  }
  bindPanel(root, { storeApi, state, reading, store, readOnly, support: store.supportLevel,
    expected: { revision: store.revision, raw: loaded.raw }, onChange: options.onChange });
  mountStudentExport(root, storeApi, state, reading, store);
}

function panelMarkup(activity, state, reading, store) {
  const recordId = recordIdFor(activity, state, reading);
  const record = store.records[recordId] ?? null;
  if (record && !recordForCurrentReading(activity, state, reading, record)) {
    return '<section class="reflection-other"><p>Your saved reflection is kept. Its original story context cannot be confirmed here.</p></section>';
  }
  const evidence = evidenceForRecord(activity, availableEvidence(activity, state, reading), record, store.drafts[recordId]);
  const allowedEvidence = new Set(evidence.map((entry) => entry.text));
  const storedDraft = store.drafts[recordId] ?? { answer: record?.laterAnswer || record?.originalAnswer || "", evidence: record?.laterEvidence?.length ? record.laterEvidence : (record?.originalEvidence ?? []), changeReason: record?.changeReason ?? "" };
  const draft = {
    answer: storedDraft.answer ?? "",
    evidence: (Array.isArray(storedDraft.evidence) ? storedDraft.evidence : []).filter((text) => allowedEvidence.has(text)),
    changeReason: storedDraft.changeReason ?? record?.changeReason ?? ""
  };
  const prior = priorRecord(activity, state, reading, store);
  const earlierContexts = otherContextRecords(activity, state, reading, store);
  const support = store.supportLevel;
  const rule = evidenceRuleFor(activity, support);
  const selected = new Set(draft.evidence ?? []);
  const image = availableImage(activity, state);
  const voice = availableVoice(activity, state, reading);
  const steps = stepsFor(activity, support, Boolean(prior));
  const priorHtml = !activity.requiresPrior ? "" : prior
    ? `<div class="reflection-prior"><p>Original earlier answer:</p><blockquote>${escapeHtml(prior.originalAnswer)}</blockquote>${prior.laterAnswer ? `<p>Later earlier answer:</p><blockquote>${escapeHtml(prior.laterAnswer)}</blockquote>` : ""}</div>`
    : `<p>No earlier answer is available here. Write what you think now.</p>`;
  const recordHtml = record?.status === "completed"
    ? `<p>Original answer:</p><blockquote>${escapeHtml(record.originalAnswer)}</blockquote>${record.laterAnswer ? `<p>Later answer:</p><blockquote>${escapeHtml(record.laterAnswer)}</blockquote>` : ""}`
    : "";
  const otherHtml = earlierContexts.length
    ? `<div class="reflection-other"><p>An earlier answer from another story context is kept separately.</p></div>`
    : "";
  const prompt = promptFor(activity, support, Boolean(prior));
  return `<section class="reflection-panel" lang="en" data-activity-id="${activity.id}" data-record-id="${escapeHtml(recordId)}">
    <p class="eyebrow">Optional</p>
    <h2>A moment of reflection</h2>
    <p>Status: ${escapeHtml(statusOf(record, draft))}</p>
    <div class="reflection-support" role="group" aria-label="Language support">
      <span>Support</span>
      ${["A2", "B1", "B2"].map((level) => `<button type="button" data-support="${level}" aria-pressed="${String(support === level)}">${level}</button>`).join("")}
    </div>
    ${priorHtml}
    ${recordHtml}
    ${otherHtml}
    ${image ? `<img class="reflection-image" src="${escapeHtml(image.src)}" alt="${escapeHtml(image.alt)}">` : ""}
    ${steps.length ? `<ol>${steps.map((step) => `<li>${escapeHtml(step)}</li>`).join("")}</ol><p>Words. ${activity.gloss.map(escapeHtml).join("; ")}.</p>` : ""}
    <p class="reflection-prompt" lang="en">${escapeHtml(prompt)}</p>
    ${voice ? `<details><summary>Optional thought, text only</summary><p lang="en">${escapeHtml(voice.text)}</p></details>` : ""}
    <p id="reflection-note-${activity.id}">You may answer in English or Czech. Use evidence from the English text.</p>
    <p lang="en">${rule.required ? `Mark at least ${rule.min} passage${rule.min === 1 ? "" : "s"}.` : "You may mark a passage from the text. Looking at the portrait is separate from marking a sentence."}${rule.compare ? " You can mark more than one passage if the question asks you to compare them." : ""} You can mark a passage again to remove it.</p>
    <div class="reflection-evidence">${evidence.map((entry) => `<button type="button" class="reflection-quote" lang="en" data-evidence="${escapeHtml(entry.text)}" aria-pressed="${String(selected.has(entry.text))}">${escapeHtml(entry.text)}${entry.historical ? " · " + editionLabel(entry.text) : ""}</button>`).join("")}</div>
    <label for="reflection-answer-${activity.id}">Your answer</label>
    <textarea id="reflection-answer-${activity.id}" aria-describedby="reflection-note-${activity.id}" spellcheck="true" autocomplete="off">${escapeHtml(draft.answer ?? "")}</textarea>
    ${record?.status === "completed" ? `<label for="reflection-reason-${activity.id}">If you changed your view, you may say why. This is optional.</label><textarea id="reflection-reason-${activity.id}" spellcheck="true">${escapeHtml(draft.changeReason ?? "")}</textarea>` : ""}
    <div class="reflection-actions">
      <button type="button" class="button button-secondary" data-reflection-save>Save reflection</button>
      <button type="button" class="subtle-button" data-reflection-skip>Skip this reflection</button>
      <button type="button" class="subtle-button" data-reflection-feedback>Show feedback</button>
    </div>
    <p class="reflection-status" tabindex="-1" role="status" aria-live="polite"></p>
    <div data-rescue hidden>
      <button type="button" class="button button-secondary" data-download-draft>Download my draft</button>
      <button type="button" class="subtle-button" data-retry-draft>Try saving the draft again</button>
      <button type="button" class="subtle-button" data-discard-draft>Discard unsaved changes</button>
    </div>
    <div class="reflection-feedback hidden" role="status" aria-live="polite"></div>
  </section>`;
}

function bindPanel(root, ctx) {
  // All activity cards share one store revision. A single local writer owns it.
  // During a lock wait keep the newest complete snapshot for each card.
  const dirty = new Set();
  const queued = new Map();
  let draining = null;
  let command = null;
  const syncGuard = () => protect(command || dirty.values().next().value || null);
  const advance = result => { ctx.expected = { revision: result.store.revision, raw: result.raw }; };

  async function drain() {
    while (queued.size) {
      const [panel, job] = queued.entries().next().value;
      queued.delete(panel);
      const result = await saveDraftCoordinated(ctx.storeApi, panel.dataset.recordId, job.draft, ctx.expected);
      if (result.ok) advance(result);
      if (queued.has(panel)) continue;
      if (result.ok) {
        dirty.delete(panel);
        panel.querySelector("[data-rescue]").hidden = true;
        job.announce("Draft saved.");
      } else {
        job.keepUnsaved(result, job.fallback);
      }
    }
    draining = null;
    syncGuard();
  }

  root.querySelectorAll(".reflection-panel[data-record-id]").forEach((panel) => {
    const recordId = panel.dataset.recordId;
    const activityId = panel.dataset.activityId;
    const activity = activitiesForScene(ctx.state.sceneId).find(item => item.id === activityId);
    const status = panel.querySelector(".reflection-status");
    const rescue = panel.querySelector("[data-rescue]");
    const retry = panel.querySelector("[data-retry-draft]");
    const discard = panel.querySelector("[data-discard-draft]");
    const answer = panel.querySelector("textarea[id^='reflection-answer-']");
    const reasonField = panel.querySelector("textarea[id^='reflection-reason-']");
    const hasPrior = Boolean(panel.querySelector(".reflection-prior"));
    const question = {
      version: 1, level: ctx.support, activityId, hasPrior,
      variant: !hasPrior && activity.requiresPrior && activity["promptWithoutPrior" + ctx.support] ? "without-prior" : "standard",
      contextKey: contextKeyFor(activity, ctx.state, ctx.reading),
      text: panel.querySelector(".reflection-prompt").textContent
    };
    const readDraft = () => ({
      answer: answer.value,
      evidence: [...panel.querySelectorAll("[data-evidence][aria-pressed='true']")].map((button) => button.dataset.evidence),
      changeReason: reasonField?.value ?? ""
    });
    const initial = readDraft();
    const announce = text => { status.textContent = text; };
    const readOnlyMessage = "Automatic saving is unavailable in this browser. Download your draft before leaving.";
    const keepUnsaved = (result, fallback) => {
      dirty.add(panel);
      rescue.hidden = false;
      retry.hidden = ctx.readOnly || result.reason === "stale";
      discard.hidden = false;
      const message = result.reason === "stale"
        ? "The saved reflections changed in another tab. This edit is not saved. Download your draft before reloading."
        : ctx.readOnly ? readOnlyMessage : fallback + " Keep this page open or download your draft.";
      announce(message);
      syncGuard();
    };
    const persistDraft = async (fallback = "The draft could not be saved.") => {
      dirty.add(panel);
      syncGuard();
      rescue.hidden = false;
      retry.hidden = true;
      discard.hidden = true;
      announce("Saving your draft. Please wait before leaving.");
      queued.set(panel, { draft: readDraft(), announce, keepUnsaved, fallback });
      draining ??= drain();
      await draining;
      return { ok: !dirty.size, reason: dirty.size ? "unsaved" : null };
    };
    if (ctx.readOnly) {
      announce(readOnlyMessage);
      panel.querySelectorAll("[data-support], [data-reflection-save], [data-reflection-skip]")
        .forEach(control => { control.disabled = true; });
    }
    answer.addEventListener("input", () => persistDraft());
    reasonField?.addEventListener("input", () => persistDraft("The draft justification could not be saved."));
    panel.querySelector("[data-download-draft]").onclick = () => {
      const draft = readDraft();
      downloadCopy([question.text, draft.answer, ...draft.evidence, draft.changeReason].filter(Boolean).join("\n\n"),
        "my-reflection.txt", status);
    };
    retry.onclick = () => persistDraft();
    discard.onclick = () => {
      if (draining || command || !window.confirm("Discard your unsaved changes to this reflection? Download a copy first if you need it.")) return;
      dirty.delete(panel);
      syncGuard();
      if (!dirty.size) return ctx.onChange?.();
      answer.value = initial.answer;
      if (reasonField) reasonField.value = initial.changeReason;
      panel.querySelectorAll("[data-evidence]").forEach(button => button.setAttribute("aria-pressed", String(initial.evidence.includes(button.dataset.evidence))));
      rescue.hidden = true;
      announce("Unsaved changes discarded.");
    };

    async function perform(button) {
      const draft = readDraft();
      const support = button.dataset.support;
      const skip = button.hasAttribute("data-reflection-skip");
      if (!support && !skip) {
        const rule = evidenceRuleFor(activity, ctx.support);
        if (!draft.answer.trim()) return announce("Write an answer before you finish. You can still skip this reflection.");
        if (rule.required && draft.evidence.length < rule.min) return announce("Mark the required evidence before you finish. You can still skip this reflection.");
        const allowed = new Set(evidenceForRecord(activity, availableEvidence(activity, ctx.state, ctx.reading), ctx.store.records[recordId], ctx.store.drafts[recordId]).map(entry => entry.text));
        if (draft.evidence.some(text => !allowed.has(text))) return announce("A marked passage does not belong to this reading.");
      }
      command = panel;
      syncGuard();
      const controls = root.querySelectorAll("textarea,button:not([data-download-draft]):not(:disabled)");
      controls.forEach(control => { control.disabled = true; });
      try {
        const saved = await persistDraft();
        if (!saved.ok && !dirty.has(panel)) {
          announce("Another draft still needs attention. Check it before continuing.");
          return;
        }
        if (support) {
          if (!saved.ok) return keepUnsaved(saved, "The draft could not be saved. Language support was not changed.");
        } else if (!saved.ok) return;
        const input = {
          readingId: readingIdFor(ctx.state), activityId, contextKey: question.contextKey,
          supportLevel: ctx.support, branchState: branchState(ctx.state), question,
          answer: draft.answer, evidence: draft.evidence, changeReason: draft.changeReason.trim() || null
        };
        announce("Checking your save. Please wait before leaving.");
        const result = support ? await writeSupportCoordinated(ctx.storeApi, support, ctx.expected)
          : skip ? await skipRecordCoordinated(ctx.storeApi, recordId, input, ctx.expected)
            : await completeRecordCoordinated(ctx.storeApi, recordId, input, ctx.expected);
        if (!result.ok) return keepUnsaved(result, "The change could not be saved.");
        advance(result);
        const notice = support ? "" : skip ? "Reflection skipped. The story can continue." : "Reflection saved.";
        ctx.onChange?.(notice);
        const replacement = root.querySelector('[data-activity-id="' + activityId + '"]');
        replacement?.querySelector(support ? '[data-support="' + support + '"]' : ".reflection-status")?.focus({ preventScroll: true });
      } finally {
        controls.forEach(control => { control.disabled = false; });
        command = null;
        syncGuard();
      }
    }

    panel.addEventListener("click", event => {
      const quote = event.target.closest("[data-evidence]");
      if (quote) {
        quote.setAttribute("aria-pressed", String(quote.getAttribute("aria-pressed") !== "true"));
        return persistDraft("The marked passage could not be saved.");
      }
      const button = event.target.closest("[data-support], [data-reflection-save], [data-reflection-skip]");
      if (button && !command && !ctx.readOnly) return perform(button);
      if (event.target.closest("[data-reflection-feedback]")) {
        const draft = readDraft();
        const box = panel.querySelector(".reflection-feedback");
        const activity = activitiesForScene(ctx.state.sceneId).find((item) => item.id === panel.dataset.activityId);
        box.classList.remove("hidden");
        box.innerHTML = `<p lang="en">${draft.evidence.length ? "Factual check: the marked passages belong to this path." : "Factual check: no passage from this path is marked yet."}</p><p lang="en">Evidence: marking a passage does not by itself prove that the whole interpretation is sound.</p><p lang="en">Literary interpretation: the application cannot mark an open reading right or wrong, in English or in Czech.</p><p lang="en">Moral argument: there is no moral score. A teacher can discuss act, motive, consequence and responsibility.</p>${draft.answer.trim() ? `<p lang="en">One possible reading, shown only after your own answer. It is not the only defensible reading:</p><p lang="en">${escapeHtml(activity.sample)}</p>` : "<p lang=\"en\">Write your own answer before a sample reading is shown.</p>"}`;
      }
    });
  });
}
