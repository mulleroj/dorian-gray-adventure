// On this screen the DOM contains only the current student view or the cover.
export function createPresentation({ app, state, player, stopAudio, render, t, esc, setView, A,
  presentationLesson, excerptAllowed, resolvedViews, visibleBlocks }) {
  function presentation() {
    const session = state.presentation;
    const blocks = session && visibleBlocks();
    const current = blocks?.[session.index];
    state.selectedThought = current?.thought || null;
    if (!current) return cover();
    const { heading, studentLine, label, block, paragraphs, words, illustration, illustrationNote, evidence, thought } = current;
    const paused = session.paused;
    const portrait = illustration?.kind === "portrait";
    const hideTitle = portrait && !state.reveal && heading === illustration.alt;
    return `<main class="presentation" id="content" tabindex="-1">
      <p class="progress" role="status" data-block-minutes="${block.minutes}">${paused ? "Paused · " : ""}${session.index + 1} / ${blocks.length} · ${esc(label)} · ${block.minutes} min</p>
      <h1>${hideTitle ? "What do you notice in this portrait?" : esc(heading || studentLine)}</h1>
      ${paragraphs.map(line => `<p class="student">${esc(line)}</p>`).join("")}
      ${words.length ? `<ul>${words.map(word => `<li class="student">${esc(word.term)}${word.meaning ? " — " + esc(word.meaning) : ""}</li>`).join("")}</ul>` : ""}
      ${portrait ? `<div class="portrait-study">
        <img class="lit" src="${esc(illustration.src)}" alt="${state.reveal ? esc(illustration.alt) : "Dorian's portrait. Look at his eyes and mouth."}">
        <div class="face-detail" aria-hidden="true"><img src="${esc(illustration.src)}" alt=""></div>
      </div>` : illustration ? `<img class="lit" src="${esc(illustration.src)}" alt="${esc(illustration.alt)}">` : ""}
      ${illustration && (!portrait || state.reveal) ? `<p class="student">${esc(illustrationNote)}</p>` : ""}
      ${state.reveal && evidence.length ? `<div class="student">${evidence.map(line => `<p>${esc(line)}</p>`).join("")}<p>What other reading can the words support?</p></div>` : ""}
      ${thought ? `<div class="row"><button id="play-voice" ${paused ? "disabled" : ""}>Play / replay</button><button id="stop-voice">Stop</button>
        <button id="show-voice" aria-expanded="false" aria-controls="voice-text">Show the words</button>
        <span role="status" id="audio-status"></span></div><p class="student" id="voice-text" hidden></p>` : ""}
      <div class="row controls">
        <button id="prev-block" ${paused || !session.index ? "disabled" : ""}>Previous</button>
        <button id="pause-block" aria-pressed="${paused}">${paused ? "Resume" : "Pause"}</button>
        <button id="next-block" ${paused || session.index + 1 === blocks.length ? "disabled" : ""}>Next</button>
        ${evidence.length || portrait ? `<button id="reveal-block" aria-expanded="${state.reveal}">${portrait ? (state.reveal ? "Hide description" : "Show description") : (state.reveal ? "Hide evidence" : "Show possible evidence")}</button>` : ""}
        <button id="full-screen" aria-pressed="${!!document.fullscreenElement}">Full screen</button>
        <button id="hide-screen">Cover · Esc</button><button data-view="cover-exit">End</button>
      </div></main>`;
  }

  function cover() {
    return `<main id="content" class="cover" tabindex="-1"><h1>${t("Projekce je zakrytá.", "Presentation covered.")}</h1>
      ${state.presentation ? `<button id="stay-cover">${t("Pokračovat v projekci", "Resume presentation")}</button>` : ""}
      <div><p>${t("Příprava obsahuje spoilery. Nejprve odpojte projekci.", "Preparation contains spoilers. Disconnect the projector first.")}</p>
      <button id="confirm-leave">${t("Vrátit se do přípravy", "Return to preparation")}</button></div></main>`;
  }

  function hideScreen() {
    stopAudio();
    state.selectedThought = null;
    state.reveal = false;
    state.view = "cover";
    history.replaceState({view: "cover"}, "", "#cover");
    render();
  }

  function step(delta) {
    if (state.presentation.paused) return;
    const next = state.presentation.index + delta;
    if (next < 0 || next >= visibleBlocks().length) return;
    stopAudio();
    state.reveal = false;
    state.presentation.index = next;
    render();
    app.querySelector("h1").focus({preventScroll:true});
  }

  function bindPresentation() {
    const on = (id, action) => app.querySelector("#" + id)?.addEventListener("click", action);
    on("start-presentation", () => {
      const item = presentationLesson();
      if (!item) return;
      if (!excerptAllowed(item) && !state.context.complete) return setView("context");
      const views = resolvedViews(item);
      if (views.length !== item.blocks.length || views.reduce((sum, view) => sum + view.block.minutes, 0) !== item.minutes) {
        window.alert(t("Část hodiny není dostupná. Ověřte scény, náhrady a čas.", "Check scenes, alternatives and timing."));
        return;
      }
      state.presentation = { lesson: item, index: 0, paused: false };
      state.view = "presentation";
      history.pushState({view: "presentation"}, "", "#presentation");
      render();
    });
    on("next-block", () => step(1));
    on("prev-block", () => step(-1));
    on("pause-block", () => { state.presentation.paused = !state.presentation.paused; stopAudio(); render(); });
    on("reveal-block", () => { state.reveal = !state.reveal; stopAudio(); render(); });
    on("hide-screen", hideScreen);
    on("full-screen", async () => {
      try {
        if (document.fullscreenElement) await document.exitFullscreen();
        else await document.documentElement.requestFullscreen();
      } catch {
        app.querySelector("#full-screen").textContent = "Full screen unavailable";
      }
    });
    on("play-voice", () => {
      const thought = state.selectedThought;
      if (!thought || state.presentation.paused) return;
      const verified = A.selectThought(thought.sceneId, state.context);
      if (verified?.scene === thought.scene && verified.file === thought.file && verified.en === thought.en) {
        player.replay(thought, thought.sceneId);
      }
    });
    on("stop-voice", () => player.stop());
    on("show-voice", event => {
      const node = app.querySelector("#voice-text");
      node.hidden = !node.hidden;
      node.textContent = node.hidden ? "" : state.selectedThought.en;
      event.currentTarget.setAttribute("aria-expanded", String(!node.hidden));
      event.currentTarget.textContent = node.hidden ? "Show the words" : "Hide the words";
    });
    on("confirm-leave", () => {
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
      state.presentation = null;
      state.selectedThought = null;
      setView("prep");
    });
    on("stay-cover", () => {
      if (!state.presentation) return;
      state.view = "presentation";
      history.replaceState({view: "presentation"}, "", "#presentation");
      render();
    });
  }

  window.addEventListener("keydown", event => {
    if (state.view !== "presentation" || event.altKey || event.ctrlKey || event.metaKey) return;
    const action = {ArrowRight:"next-block", ArrowLeft:"prev-block", Escape:"hide-screen", p:"pause-block"}[event.key];
    if (action) { event.preventDefault(); app.querySelector("#" + action)?.click(); }
  });
  document.addEventListener("fullscreenchange", () => {
    if (state.view !== "presentation") return;
    if (!document.fullscreenElement) hideScreen();
    else app.querySelector("#full-screen")?.setAttribute("aria-pressed","true");
  });
  window.addEventListener("popstate", () => {
    if (state.presentation || state.view === "cover" || ["#presentation","#cover"].includes(location.hash)) hideScreen();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && state.view === "presentation") hideScreen();
  });
  window.addEventListener("pagehide", () => {
    if (state.view === "presentation") hideScreen();
    else stopAudio();
  });
  window.addEventListener("beforeprint", () => {
    if (state.view === "presentation") hideScreen();
  });
  return { presentation, cover, bindPresentation, hideScreen };
}
