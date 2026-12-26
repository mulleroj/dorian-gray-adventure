import { canOfferSharing, readReflections, selectedText } from "./student-export.js";
import { READING_ACTIVITY_STORAGE } from "../reading-activity-data.js";
import { progressKeys } from "../progress-store.js";

export function mountStudentExport(root, storeApi, state, reading, store) {
  if (storeApi.key !== READING_ACTIVITY_STORAGE.playerKey || reading.warningPending ||
      !Object.values(store.records).some(r => r.readingId === state.startedAt && r.status === "completed")) return;
  if (!canOfferSharing(state, reading, store)) return;
  const read = () => readReflections(state, reading);
  const open = document.createElement("button");
  open.type = "button";
  open.className = "subtle-button";
  open.setAttribute("aria-haspopup", "dialog");
  open.dataset.studentExport = "";
  open.textContent = "Share saved reflection";
  open.addEventListener("click", () => share(open, read));
  root.append(open);
}

function share(open, read) {
  const snapshot = read();
  const dialog = document.createElement("dialog");
  dialog.className = "modal student-export";
  dialog.setAttribute("aria-labelledby", "student-export-title");
  dialog.innerHTML = `<div class="modal-card">
    <button class="modal-close" type="button" aria-label="Close">×</button>
    <p class="eyebrow">Optional · Your choice</p>
    <h2 id="student-export-title">Share saved reflection</h2>
    <p>Choose what to include. Your journal notes stay private. Nothing is sent to your teacher.</p>
    <div data-select>
      <label>Saved reflection<select></select></label>
      <p data-question-note>We can’t verify the exact original question, so it is left out.</p>
      <fieldset><legend>Include in my copy</legend><div data-fields></div></fieldset>
    </div>
    <h3 id="student-preview-title">Preview</h3>
    <pre aria-labelledby="student-preview-title" data-preview tabindex="0"></pre>
    <div class="reflection-actions">
      <button class="button button-primary" type="button" data-copy disabled>Copy selection</button>
      <button class="button button-secondary" type="button" data-print disabled>Print / Save PDF</button>
      <button class="subtle-button" type="button" data-close>Close</button>
    </div>
    <p role="status"></p>
  </div>`;
  const sheet = document.createElement("pre");
  sheet.className = "student-export-sheet";
  document.body.append(dialog, sheet);
  document.body.classList.add("sharing-reflection");
  const find = selector => dialog.querySelector(selector);
  const fields = find("[data-fields]");
  const preview = find("[data-preview]");
  const picker = find("select");
  const copy = find("[data-copy]");
  const print = find("[data-print]");
  const status = find("[role=status]");
  const controller = new AbortController();
  const options = { signal: controller.signal };
  let stale = false;
  function refresh(change = false) {
    const current = read();
    if (stale || !current?.rows.length || !open.isConnected ||
        current.progress !== snapshot?.progress || current.revision !== snapshot?.revision ||
        JSON.stringify(current.rows) !== JSON.stringify(snapshot.rows)) {
      stale = true;
      find("[data-select]").hidden = true;
      fields.replaceChildren();
      picker.replaceChildren();
      preview.textContent = sheet.textContent = "";
      copy.disabled = print.disabled = true;
      status.textContent = "The saved reading or reflection has changed or is unavailable. Close and reload to check it again.";
      return "";
    }
    const row = current.rows[picker.selectedIndex];
    if (change) {
      fields.replaceChildren();
      find("[data-question-note]").hidden = row.fields.some(field => field.id === "prompt");
      for (const field of row.fields) {
        const label = document.createElement("label");
        const box = document.createElement("input");
        box.type = "checkbox";
        box.value = field.id;
        const caption = document.createElement("span");
        const heading = document.createElement("strong");
        heading.textContent = field.label;
        caption.append(heading, field.value);
        label.append(box, caption);
        fields.append(label);
      }
    }
    const ids = new Set([...fields.querySelectorAll("input:checked")].map(box => box.value));
    const text = selectedText(row, ids);
    preview.textContent = sheet.textContent = text;
    copy.disabled = print.disabled = !text;
    status.textContent = text ? "" : "Choose at least one item to copy or print.";
    return text;
  }

  for (const row of snapshot?.rows ?? []) picker.add(new Option(row.title, row.id));
  picker.selectedIndex = picker.length - 1;
  picker.addEventListener("change", () => refresh(true));
  fields.addEventListener("change", () => refresh());
  copy.addEventListener("click", async () => {
    const text = refresh();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (!stale) status.textContent = "Selection copied.";
    } catch {
      if (!stale) status.textContent = "Copy is unavailable. Select the text in the preview and copy it manually.";
    }
  });
  print.addEventListener("click", () => { if (refresh()) window.print(); });
  window.addEventListener("beforeprint", () => refresh(), options);
  window.addEventListener("storage", event => {
    if (!event.key || event.key === READING_ACTIVITY_STORAGE.playerKey ||
        event.key === READING_ACTIVITY_STORAGE.playerKey + "-pending" || progressKeys.includes(event.key)) refresh();
  }, options);
  const close = () => dialog.close();
  window.addEventListener("hashchange", close, options);
  window.addEventListener("pagehide", close, options);
  find(".modal-close").addEventListener("click", close);
  find("[data-close]").addEventListener("click", close);
  dialog.addEventListener("close", () => {
    controller.abort();
    sheet.remove();
    dialog.remove();
    document.body.classList.remove("sharing-reflection");
    if (open.isConnected && !document.querySelector("dialog[open]")) open.focus({ preventScroll: true });
  }, { once: true });
  refresh(true);
  dialog.showModal();
}
