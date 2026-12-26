import { changedSince, pendingWrite, progressKeys, readProgress, openProgress } from "./progress-store.js";

const messages = {
  unavailable: "We can’t read your saved story. Check your browser settings and try again.",
  incomplete: "Part of your saved story is missing. We have kept the original data.",
  corrupt: "We couldn’t open your saved story. We have kept the original data.",
  unsupported: "This story uses a different version. We have kept the original data.",
  missing: "Your saved story is missing. Check the backup before you start again.",
  conflict: "Your saved story has changed in another tab. We have kept those changes.",
  failed: "We couldn’t save your progress. Keep this tab open and try again.",
  "no-lock": "This browser cannot save safely here. Use a recent browser and a secure connection."
};

function warnOnLeave(event) {
  event.preventDefault();
  event.returnValue = true;
}

function download(raw) {
  const url = URL.createObjectURL(new Blob([raw], { type: "application/octet-stream" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "dorian-story-backup-" + Date.now() + ".txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function progressUI(app, initial, getState, display, newStory, canLeave = () => true) {
  let base = initial;
  let pending = null;
  let busy = false;
  let notice;
  const saveStatus = document.querySelector("#save-status");
  let problem;
  const dialog = document.createElement("dialog");
  dialog.className = "modal progress-dialog";
  dialog.setAttribute("aria-labelledby", "progress-title");
  dialog.setAttribute("aria-describedby", "progress-message");
  dialog.innerHTML = `
    <div class="modal-card">
      <p class="eyebrow"><span aria-hidden="true">✦</span> The Portrait’s Secret</p>
      <h2 id="progress-title" tabindex="-1">Your saved story</h2>
      <p id="progress-message"></p>
      <div class="progress-actions"></div>
      <p class="progress-feedback" role="status"></p>
    </div>`;
  document.body.append(dialog);
  const title = dialog.querySelector("h2");
  const actions = dialog.querySelector(".progress-actions");
  const feedback = dialog.querySelector(".progress-feedback");

  function dismiss() {
    problem = null;
    dialog.close();
    window.removeEventListener("beforeunload", warnOnLeave);
  }

  function showProblem(kind) {
    notice?.remove();
    saveStatus.textContent = "";
    problem = kind;
    const conflict = kind === "conflict";
    const unreadable = ["missing", "corrupt", "unsupported", "incomplete"].includes(kind);
    const draft = pending?.state ?? getState();
    title.textContent = conflict ? "Your story has changed" : pending ? "Progress not saved" : "Your saved story";
    dialog.querySelector("#progress-message").textContent = messages[kind]
      + (pending && conflict ? " Your choice here is not saved. Download it before you switch." : "");
    actions.replaceChildren();
    feedback.textContent = "";
    function add(id, label, handler) {
      const button = document.createElement("button");
      button.type = "button";
      button.dataset.progress = id;
      button.className = "button " + (actions.childElementCount ? "button-secondary" : "button-primary");
      button.textContent = label;
      button.onclick = () => { if (!busy) handler(); };
      actions.append(button);
    }
    if (conflict) {
      add("load", "Load latest progress", loadLatest);
    } else if (kind !== "no-lock") {
      add("retry", "Try again", retry);
    }
    if (unreadable && base.backup) {
      add("restore", "Restore previous progress", () => {
        const warning = kind === "missing" ? "Restore your previous story?"
          : "Restore your previous story? We will keep the copy we cannot read now. It will replace any older damaged copy.";
        if (window.confirm(warning)) {
          save(base.backup, "restore");
        }
      });
    }
    if (draft || (unreadable && base.raw !== null)) {
      add("download", "Download a backup", () => {
        try {
          download(draft ? JSON.stringify(draft) : base.raw);
        } catch {
          feedback.textContent = "We couldn’t make a backup. Keep this tab open and try again.";
        }
      });
    }
    if (unreadable) {
      add("restart", "Start a new story", () => {
        if (window.confirm("Start a new story? This replaces your progress and any previous backup. Download a copy first.")) {
          save(newStory(), "restart");
        }
      });
    }
    if (!dialog.open) dialog.showModal();
    title.focus();
  }

  function loadLatest() {
    if (!canLeave()) {
      dialog.close();
      saveStatus.textContent = "Keep a copy of your unsaved text before loading a different reading.";
      return;
    }
    const latest = openProgress();
    if (latest.kind === "unavailable") return showProblem("unavailable");
    if (pending) {
      const question = latest.state ? "Load the saved story? You will lose your unsaved choice in this tab."
        : "We can’t open a saved story. If you continue, you’ll lose your unsaved choice. To download a copy first, choose Cancel. Continue?";
      if (!window.confirm(question)) return;
    }
    pending = null;
    base = latest;
    dismiss();
    display(latest.state ?? null);
    if (!latest.state && latest.kind !== "empty") showProblem(latest.kind);
  }

  function retry() {
    if (pending) return submit();
    if (!base.state) return loadLatest();
    const latest = readProgress();
    if (!latest.slots) return showProblem("unavailable");
    if (changedSince(base, latest)) return showProblem("conflict");
    dismiss();
  }

  function refresh() {
    if (busy) return;
    const latest = readProgress();
    if (!latest.slots) {
      if (!pending && problem !== "unavailable") showProblem("unavailable");
    } else if (base.slots && changedSince(base, latest) && !pending && problem !== "conflict") {
      showProblem("conflict");
    }
  }

  async function submit(mode) {
    busy = true;
    notice?.remove();
    saveStatus.textContent = "";
    app.setAttribute("aria-busy", "true");
    try {
      const result = await pending.commit();
      if (!result.state) return showProblem(result.kind);
      const refreshScene = pending.state !== getState();
      base = result;
      pending = null;
      dismiss();
      if (refreshScene) display(result.state);
      if (mode === "manual" || !mode) {
        const saved = document.createElement("div");
        saved.className = "save-notice";
        saved.setAttribute("aria-hidden", "true");
        saved.textContent = "Your progress has been saved.";
        saveStatus.textContent = saved.textContent;
        const panel = app.querySelector(".state-panel");
        (panel ?? app).append(saved);
        notice = saved;
        setTimeout(() => saved.remove(), 2200);
      }
    } finally {
      busy = false;
      app.removeAttribute("aria-busy");
    }
  }

  function save(state, mode = "auto") {
    if (busy || pending) return;
    pending = pendingWrite(base, state, mode);
    window.addEventListener("beforeunload", warnOnLeave);
    return submit(mode);
  }

  window.addEventListener("storage", event => {
    if (event.key === null || progressKeys.includes(event.key)) refresh();
  });
  for (const event of ["pageshow", "focus", "popstate", "hashchange"]) {
    window.addEventListener(event, refresh);
  }
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") refresh();
  });
  // Escape returns to the page. A new action reopens the warning instead of
  // changing this tab's progress. The unsaved draft stays in memory.
  if (!base.state && base.kind !== "empty") showProblem(base.kind);
  return {
    save,
    blocked() {
      if (problem && !dialog.open) showProblem(problem);
      return busy || Boolean(problem);
    }
  };
}
