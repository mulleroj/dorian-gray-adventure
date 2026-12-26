import { cards } from "./lessons.js";
import { catalog as source } from "./catalog.js";
import { lessonPack } from "./lessons.js";

// A shared excerpt is a teaching resource, never a visit to a scene.
// Only reviewed, unconditional text ranges from the original lesson catalogue qualify.
const selections = {
  "chapter-1": {
    sceneId: "c1-youth-question",
    first: "Lord Henry leads you",
    last: "see what time has taken.'",
    terms: ["worth having", "fleeting"],
    evidence: "'Youth is the one thing worth having,' he says.",
    opening: "What do people mean when they say that time flies?",
    A2: "What does Lord Henry want to keep? Find his words.",
    B1: "What does Lord Henry say about youth? Which words make him sound certain?",
    B2: "How does Lord Henry turn a personal belief into a supposed law? Compare two phrases.",
    discussion: "Is Lord Henry offering advice, or trying to control his listener?"
  },
  "chapter-2": {
    sceneId: "c2-many-heroines",
    first: "From the balcony,",
    last: "Yet between scenes, Sibyl's face is quiet.",
    terms: ["heroine", "audience", "illusion", "between scenes"],
    evidence: "Each voice is different. Each movement seems exact.",
    opening: "What can an actor change without changing clothes?",
    A2: "What changes when Sibyl plays a new part? Find two details.",
    B1: "What does the audience admire about Sibyl? What does the observer notice between scenes?",
    B2: "How does the word ‘Yet’ shift our attention? Compare the audience's reaction with the observer's.",
    discussion: "When does admiration become a way of ignoring a real person?"
  },
  "chapter-3": {
    sceneId: "c3-basil-questions",
    first: "Basil does not move",
    last: "He asks whether trust can move in both directions.",
    terms: ["studio", "privacy", "trust"],
    evidence: "He does not ask you to surrender your privacy. He asks whether trust can move in both directions.",
    opening: "What helps two friends trust each other?",
    A2: "What does Basil ask about? Find the word he uses for keeping some things to yourself.",
    B1: "What does Basil want to understand about Dorian?",
    B2: "How does Basil's memory of the studio shape his question about trust? Use two details.",
    discussion: "Can two people trust each other and still keep some things private?"
  },
  "chapter-4": {
    sceneId: "c4-whispers",
    first: "A conversation stops when you approach.",
    last: "They have not proved what the pattern means.",
    terms: ["invitation", "uncertainty", "distance"],
    evidence: "People have observed a pattern of absences and distance. They have not proved what the pattern means.",
    opening: "If a room suddenly goes quiet, what could explain it?",
    A2: "What changes in the room? Find two actions.",
    B1: "What do people observe, and what do they only guess?",
    B2: "How does the passage create suspicion without proving a cause? Compare two details.",
    discussion: "Can a story change the way people act before they know whether it is true?"
  },
  "chapter-5": {
    sceneId: "c5-what-people-say",
    first: "Basil speaks carefully.",
    last: "Your young face makes the worst stories hard for Basil to believe.",
    terms: ["proof", "face", "explain"],
    evidence: "Your young face makes the worst stories hard for Basil to believe.",
    opening: "What would make a story you heard from a friend more reliable?",
    A2: "What does Basil see? What does he only hear from others?",
    B1: "Why does Basil doubt the rumours? Choose a sentence that explains his reaction.",
    B2: "What are the limits of the witnesses' knowledge and of Basil's judgement? Use two details.",
    discussion: "Is seeing evidence the same as understanding a person?"
  },
  "chapter-6": {
    sceneId: "c6-the-good-act",
    first: "The act was small.",
    last: "That right belonged to her before you noticed it.",
    terms: ["act", "freedom", "life"],
    evidence: "She simply kept the right to choose her own life.",
    opening: "How can giving someone space help them make their own choice?",
    A2: "What did the young woman want? What did the other person stop doing?",
    B1: "Who had the right to decide? Which sentence tells us when that right began?",
    B2: "How do the two short sentences about heroism and applause affect your reading of the act?",
    discussion: "Can one good action prove that a person has changed?"
  }
};

function excerpt(lesson) {
  if (!lesson || lesson.kind !== "no-previous-reading" || !lessonPack.lessons.includes(lesson)) return null;
  const selection = selections[lesson.chapterId];
  if (!selection || lesson.id !== "lesson-" + lesson.chapterId + "-unread-45") return null;
  const scene = source.scenes[selection.sceneId];
  if (!scene || scene.contentWarning || scene.chapterId !== lesson.chapterId) return null;

  // Bound both ends. Never extend the excerpt into later or conditional paragraphs.
  const [first, second, third] = scene.segments;
  const parts = [first, second];
  if (!second?.text.includes(selection.last)) parts.push(third);
  if (parts.some((part) => !part || part.when || part.sensitive || typeof part.text !== "string")) return null;
  const text = parts.map((part) => part.text).join("\n\n");
  const start = text.indexOf(selection.first);
  const end = text.indexOf(selection.last);
  if (start < 0 || end < start) return null;
  const passage = text.slice(start, end + selection.last.length);
  if (!passage.includes(selection.evidence)) return null;
  return { selection, passage };
}

function preview(lesson) {
  return excerpt(lesson)?.passage || "";
}

function views(lesson, level) {
  const resource = excerpt(lesson);
  if (!resource) return [];
  const { selection, passage } = resource;
  const question = ["A2", "B1", "B2"].includes(level) ? selection[level] : selection.B1;
  const words = selection.terms.map((term) => ({ term, meaning: source.glossary[term] }));
  const sections = {
    opening: { label: "First thoughts", heading: selection.opening, paragraphs: [cards[lesson.chapterId][level]] },
    reading: { label: "Shared reading", heading: "Read twice. Mark one detail that catches your attention.", paragraphs: passage.split("\n\n") },
    vocabulary: { label: "Words in context", heading: "Find these words in the passage. Explain one to a partner.", words },
    comprehension: { label: "Reading for evidence", heading: question, evidence: [selection.evidence] },
    discussion: { label: "Discuss in pairs", heading: selection.discussion },
    reflection: { label: "Exit note", heading: "What can this passage alone tell us? You may answer in English, Czech or both." }
  };
  return lesson.blocks.map((block) => {
    const section = sections[block.type];
    return {
      status: "confirmed",
      originalStatus: "confirmed",
      usedAlternative: false,
      block: { id: block.id, type: block.type, minutes: block.minutes },
      paragraphs: [], words: [], evidence: [],
      illustration: null, illustrationNote: "", thought: null,
      studentLine: section.heading,
      ...section
    };
  });
}

export const excerpts = { preview, views };
