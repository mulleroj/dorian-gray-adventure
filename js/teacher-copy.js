export function teacherFacingText(value) {
  return String(value)
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\bportrait-destroyed\b/g, "Dorian attempts to destroy the portrait")
    .replace(/\btruth-faced\b/g, "Dorian faces the truth")
    .replace(/\bsecret-kept\b/g, "Dorian keeps the secret")
    .replace(/\bdead-canonical\b/g, "the canonical death ending")
    .replace(/\balive-estranged\b/g, "Dorian and Sibyl live apart")
    .replace(/\balive-together\b/g, "Dorian and Sibyl remain together")
    .replace(/\balive-separated\b/g, "Basil survives and keeps his distance")
    .replace(/\balive-helping\b/g, "Basil survives and offers limited help")
    .replace(/universal Stage [456](?: milestone| event)?/gi, "shared portrait change")
    .replace(/\bStage [456]\b/gi, "the portrait's changing appearance")
    .replace(/derived Chapter IV behaviour profile/gi, "pattern of choices in Chapter IV")
    .replace(/derived behaviour profile/gi, "pattern of choices")
    .replace(/finite outcome resolver/gi, "three possible endings")
    .replace(/outcome resolver/gi, "ending rule")
    .replace(/\bresolver\b/gi, "ending rule")
    .replace(/\bshared spine\b/gi, "common story sequence")
    .replace(/\buniversal reveal\b/gi, "shared reveal")
    .replace(/\bmilestone\b/gi, "change")
    .replace(/not implemented/gi, "not included");
}

const comparisons = {
  "sibylOutcome": {
    "dead-canonical": "In Wilde’s novel, Sibyl dies. She dies in your story too.",
    "alive-estranged": "In Wilde’s novel, Sibyl dies. In your story, she lives and chooses a life apart from you.",
    "alive-together": "In Wilde’s novel, Sibyl dies. In your story, she lives and stays with you on her own terms."
  },
  "basilOutcome": {
    "dead-canonical": "In Wilde’s novel, Dorian kills Basil. In your story, you are also responsible for Basil’s death.",
    "alive-separated": "In Wilde’s novel, Dorian kills Basil. In your story, Basil lives and chooses to stay away from you.",
    "alive-helping": "In Wilde’s novel, Dorian kills Basil. In your story, Basil lives and offers what help he can."
  },
  "chapterSixOutcome": {
    "portrait-destroyed": "In Wilde’s novel, Dorian dies and the portrait looks young again. The same happens to you and your portrait in this ending.",
    "truth-faced": "In Wilde’s novel, Dorian dies. In your story, you live and stop hiding the truth.",
    "secret-kept": "In Wilde’s novel, Dorian dies. In your story, you live and keep the secret."
  }
};

export function comparisonLines(sceneId, history) {
  const chapters = ["c2-the-morning-after", "c5-after-the-door", "c6-what-remains"];
  const index = chapters.indexOf(sceneId);
  if (index < 0) return [];
  const lines = [];
  for (const i of index === 2 ? [0,1,2] : [index]) {
    const field = Object.keys(comparisons)[i];
    const outcome = history.get(chapters[i])?.storyFacts?.[field];
    if (!Object.hasOwn(comparisons[field], outcome)) return [];
    lines.push(comparisons[field][outcome]);
  }
  return lines;
}
