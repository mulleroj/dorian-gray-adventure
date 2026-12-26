import { catalog as source } from "./catalog.js";
import { lessonPack } from "./lessons.js";

// Deep validation of an imported lesson file for the lesson builder.
// Validation checks structure, types, identifiers, limits, and time sums.
// Conditions inside the file are never trusted: the application always takes availability
// from the book catalog by scene, activity, and illustration identifiers.
const MAX_BYTES = 200000;
const LIMITS = { blocks: 24, blockMinutes: 90, id: 64, text: 2000, method: 4000, errors: 40 };
const TYPES = ["opening", "reading", "vocabulary", "comprehension", "interpretation", "discussion", "reflection", "illustration"];
const SCENE_TYPES = ["reading", "vocabulary", "comprehension"];
const LEVELS = ["A2", "B1", "B2"];
const KINDS = ["custom", "after-reading", "no-previous-reading", "teachers-study-lesson"];
const MINUTES = [15, 30, 45, 90];
const LESSON_KEYS = ["schemaVersion", "kind", "sourceLessonId", "chapterId", "level", "minutes", "blocks", "theme", "goalCs", "goalEn", "warningCs", "warningEn", "noDeviceCs", "noDeviceEn", "immutable", "levels"];
const BLOCK_KEYS = ["id", "type", "minutes", "student", "sceneId", "activityId", "illustrationId", "methodCs", "methodEn", "alternative", "priorRequired", "requires"];
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{0,63}$/;
const UNSAFE = /<\s*script|javascript:|data:text\/html|<[^>]*\bon[a-z]+\s*=|\bon(?:click|load|error|focus|blur|input|change|submit|mouse\w+|pointer\w+|key\w+|touch\w+|animation\w+|toggle|before\w+)\s*=/i;

function own(object, key) {
  return object != null && Object.prototype.hasOwnProperty.call(object, key);
}

function isPlainObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value) && (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function byteLength(text) {
  if (typeof TextEncoder === "function") return new TextEncoder().encode(text).length;
  return unescape(encodeURIComponent(text)).length;
}

function catalog() {
  return source;
}

function knownScene(id) {
  return typeof id === "string" && own(catalog().scenes, id);
}

function knownChapter(id) {
  return typeof id === "string" && catalog().chapters.some((chapter) => chapter.id === id);
}

function knownActivity(id) {
  return typeof id === "string" && catalog().activities.some((activity) => activity.id === id);
}

function knownIllustration(id) {
  return typeof id === "string" && catalog().illustrations.some((item) => item.id === id);
}

function message(cs, en) {
  return { cs, en };
}

function collector() {
  const errors = [];
  return {
    errors,
    add(cs, en) { if (errors.length < LIMITS.errors) errors.push(message(cs, en)); },
    full() { return errors.length >= LIMITS.errors; }
  };
}

function checkKeys(object, allowed, where, report) {
  for (const key of Object.keys(object)) {
    if (!allowed.includes(key)) report.add(where + ": nepovolená vlastnost „" + key + "“.", where + ": property “" + key + "” is not allowed.");
  }
}

function checkText(value, where, max, report, required) {
  if (value === undefined || value === null || (typeof value === "string" && !value.trim())) {
    if (required) report.add(where + ": chybí text.", where + ": text is missing.");
    return;
  }
  if (typeof value !== "string") { report.add(where + ": text musí být řetězec.", where + ": text must be a string."); return; }
  if (value.length > max) report.add(where + ": text je delší než " + max + " znaků.", where + ": text is longer than " + max + " characters.");
  if (UNSAFE.test(value)) report.add(where + ": text obsahuje spustitelný obsah.", where + ": text contains executable content.");
}

function checkRequires(block, where, report) {
  // Older files may repeat a catalog link. Never accept a second source of access rules.
  const value = block.requires;
  if (!isPlainObject(value) || Object.keys(value).some((key) => key !== "sceneId") ||
      !knownScene(value.sceneId) || value.sceneId !== block.sceneId) {
    report.add(where + " · Podmínky musí odpovídat odkazu na scénu. Ostatní pravidla určuje kniha.",
      where + " · Conditions must match the scene reference. The book sets all other rules.");
  }
}

function sameAim(type, alternateType) {
  // The longer templates revisit a second passage through an interpretation task.
  return type === alternateType ||
    (alternateType === "interpretation" && ["reading", "illustration"].includes(type));
}

function validateBlock(block, where, chapterId, ids, report, depth) {
  if (!isPlainObject(block)) { report.add(where + ": blok musí být objekt.", where + ": a block must be an object."); return; }
  checkKeys(block, BLOCK_KEYS, where, report);
  if (typeof block.id !== "string" || !ID_PATTERN.test(block.id)) report.add(where + ": identifikátor bloku chybí nebo má neplatný tvar.", where + ": the block identifier is missing or malformed.");
  else if (ids.has(block.id)) report.add(where + ": identifikátor „" + block.id + "“ se opakuje.", where + ": identifier “" + block.id + "” is repeated.");
  else ids.add(block.id);
  if (!TYPES.includes(block.type)) report.add(where + ": neznámý typ bloku.", where + ": unknown block type.");
  if (!Number.isInteger(block.minutes) || block.minutes < 1 || block.minutes > LIMITS.blockMinutes) report.add(where + ": délka bloku musí být celé číslo 1–" + LIMITS.blockMinutes + ".", where + ": block length must be an integer from 1 to " + LIMITS.blockMinutes + ".");
  const needsQuestion = ["opening", "discussion", "reflection", "comprehension", "interpretation"].includes(block.type) && !block.activityId;
  checkText(block.student, where + " · žákovský text", LIMITS.text, report, needsQuestion);
  checkText(block.methodCs, where + " · metodika CS", LIMITS.method, report, false);
  checkText(block.methodEn, where + " · metodika EN", LIMITS.method, report, false);
  if (own(block, "priorRequired") && typeof block.priorRequired !== "boolean") report.add(where + ": priorRequired musí být true nebo false.", where + ": priorRequired must be true or false.");

  const hasScene = own(block, "sceneId") && block.sceneId != null;
  if (hasScene) {
    if (!knownScene(block.sceneId)) report.add(where + ": neznámá scéna „" + String(block.sceneId) + "“.", where + ": unknown scene “" + String(block.sceneId) + "”.");
    else if (chapterId && catalog().scenes[block.sceneId].chapterId !== chapterId) report.add(where + ": scéna patří do jiné kapitoly.", where + ": the scene belongs to another chapter.");
  }
  if (SCENE_TYPES.includes(block.type) && !hasScene) report.add(where + ": tento typ bloku potřebuje scénu.", where + ": this block type needs a scene.");
  if (own(block, "activityId") && block.activityId != null) {
    if (!knownActivity(block.activityId)) report.add(where + ": neznámá aktivita „" + String(block.activityId) + "“.", where + ": unknown activity “" + String(block.activityId) + "”.");
    else if (chapterId) {
      const activity = catalog().activities.find((item) => item.id === block.activityId);
      const chapter = catalog().chapters.find((item) => item.id === chapterId);
      if (chapter && activity.chapter !== chapter.number) report.add(where + ": aktivita patří do jiné kapitoly.", where + ": the activity belongs to another chapter.");
    }
  }
  if (own(block, "illustrationId") && block.illustrationId != null && !knownIllustration(block.illustrationId)) report.add(where + ": neznámá ilustrace.", where + ": unknown illustration.");
  if (block.type === "illustration" && !(own(block, "illustrationId") && block.illustrationId != null)) report.add(where + ": blok ilustrace potřebuje ilustraci z katalogu.", where + ": an illustration block needs an illustration from the catalog.");
  if (block.type === "interpretation" && !(own(block, "activityId") && block.activityId) && !hasScene) report.add(where + ": interpretační blok potřebuje aktivitu nebo scénu.", where + ": an interpretation block needs an activity or a scene.");
  if (!block.student && !hasScene && !(own(block, "activityId") && block.activityId) && block.type !== "illustration") report.add(where + ": blok nemá žádný obsah.", where + ": the block has no content.");
  if (block.activityId && block.type !== "interpretation") report.add(where + " · Aktivita vyžaduje interpretační blok.", where + " · An activity needs an interpretation block.");
  if (block.illustrationId && block.type !== "illustration") report.add(where + " · Neplatné použití ilustrace.", where + " · A picture needs an illustration block.");
  if (own(block, "requires")) checkRequires(block, where, report);
  if (own(block, "alternative") && block.alternative != null) {
    if (depth > 0) report.add(where + ": náhradní blok nesmí mít další náhradu.", where + ": an alternative block may not have a further alternative.");
    else {
      validateBlock(block.alternative, where + " · náhrada", chapterId, ids, report, depth + 1);
      if (block.minutes !== block.alternative.minutes) {
        report.add(where + " · Náhrada musí trvat stejně dlouho jako původní blok.", where + " · The alternative must take the same time as the original block.");
      }
      if (!sameAim(block.type, block.alternative.type)) {
        report.add(where + " · Náhrada musí zachovat výukový účel.", where + " · The alternative must preserve the learning aim.");
      }
    }
  }
}

function validateLesson(data, sizeBytes) {
  const report = collector();
  if (typeof sizeBytes === "number" && sizeBytes > MAX_BYTES) report.add("Soubor je větší než " + MAX_BYTES + " bajtů.", "The file is larger than " + MAX_BYTES + " bytes.");
  if (!isPlainObject(data)) {
    report.add("Hodina musí být objekt JSON.", "The lesson must be a JSON object.");
    return { ok: false, errors: report.errors, lesson: null, total: 0 };
  }
  try {
    checkKeys(data, LESSON_KEYS, "hodina / lesson", report);
    if (data.schemaVersion !== 1) report.add("Nepodporovaná verze schématu.", "Unsupported schema version.");
    if (!KINDS.includes(data.kind)) report.add("Neočekávaný druh souboru.", "Unexpected file kind.");
    const chapterOk = knownChapter(data.chapterId);
    if (!chapterOk) report.add("Neznámá kapitola.", "Unknown chapter.");
    if (!LEVELS.includes(data.level)) report.add("Neznámá jazyková úroveň.", "Unknown language level.");
    if (!Number.isInteger(data.minutes) || !MINUTES.includes(data.minutes)) report.add("Nepodporovaná časová dotace. Povolené hodnoty: 15, 30, 45, 90.", "Unsupported time allocation. Allowed values: 15, 30, 45, 90.");
    if (own(data, "sourceLessonId") && data.sourceLessonId != null && (typeof data.sourceLessonId !== "string" || !ID_PATTERN.test(data.sourceLessonId))) report.add("Neplatný identifikátor zdrojové hodiny.", "Invalid source lesson identifier.");
    if (data.sourceLessonId && !lessonPack.lessons.some((item) => item.id === data.sourceLessonId && item.chapterId === data.chapterId)) {
      report.add("Vzorová hodina neodpovídá kapitole.", "The source lesson does not match the chapter.");
    }
    for (const key of ["theme", "goalCs", "goalEn", "warningCs", "warningEn", "noDeviceCs", "noDeviceEn"]) {
      if (own(data, key) && data[key] != null) checkText(data[key], "hodina · " + key, LIMITS.method, report, false);
    }
    if (own(data, "levels") && (!Array.isArray(data.levels) || !data.levels.every((level) => LEVELS.includes(level)))) report.add("Neplatný seznam úrovní.", "Invalid list of levels.");
    if (own(data, "immutable") && typeof data.immutable !== "boolean") report.add("immutable musí být true nebo false.", "immutable must be true or false.");
    let total = 0;
    if (!Array.isArray(data.blocks) || data.blocks.length === 0) report.add("Chybí bloky.", "Blocks are missing.");
    else if (data.blocks.length > LIMITS.blocks) report.add("Hodina má více než " + LIMITS.blocks + " bloků.", "The lesson has more than " + LIMITS.blocks + " blocks.");
    else {
      const ids = new Set();
      data.blocks.forEach((block, index) => {
        if (report.full()) return;
        validateBlock(block, "blok " + (index + 1) + " / block " + (index + 1), chapterOk ? data.chapterId : null, ids, report, 0);
        if (isPlainObject(block) && Number.isInteger(block.minutes)) total += block.minutes;
      });
    }
    if (Number.isInteger(data.minutes) && Array.isArray(data.blocks) && total !== data.minutes) report.add("Součet minut bloků (" + total + ") neodpovídá délce hodiny (" + data.minutes + ").", "The block minutes (" + total + ") do not add up to the lesson length (" + data.minutes + ").");
    if (report.errors.length) return { ok: false, errors: report.errors, lesson: null, total };
    const lesson = normalize(data);
    if (byteLength(JSON.stringify(lesson)) > MAX_BYTES) {
      return { ok: false, errors: [message("Příprava je pro export příliš velká.", "The draft is too large to export.")], lesson: null, total };
    }
    return { ok: true, errors: [], lesson, total };
  } catch (error) {
    return { ok: false, errors: [message("Soubor se nepodařilo ověřit. Zůstal odmítnut.", "The file could not be checked. It stays rejected.")], lesson: null, total: 0 };
  }
}

// The working copy keeps only allowlisted fields, so nothing else from the file reaches the lesson.
function normalizeBlock(block) {
  const result = { id: block.id, type: block.type, minutes: block.minutes };
  for (const key of ["student", "sceneId", "activityId", "illustrationId", "methodCs", "methodEn"]) {
    if (own(block, key) && block[key] != null) result[key] = block[key];
  }
  if (own(block, "priorRequired")) result.priorRequired = block.priorRequired;
  if (own(block, "alternative") && block.alternative) result.alternative = normalizeBlock(block.alternative);
  return result;
}

function normalize(data) {
  const lesson = {
    schemaVersion: 1,
    kind: data.kind,
    chapterId: data.chapterId,
    level: data.level,
    minutes: data.minutes,
    blocks: data.blocks.map(normalizeBlock)
  };
  for (const key of ["sourceLessonId", "theme", "goalCs", "goalEn", "warningCs", "warningEn", "noDeviceCs", "noDeviceEn"]) {
    if (own(data, key) && data[key] != null) lesson[key] = data[key];
  }
  return lesson;
}

function parseLessonText(text, sizeBytes) {
  try {
    if (typeof text !== "string") return { ok: false, errors: [message("Soubor není text.", "The file is not text.")], lesson: null };
    const bytes = typeof sizeBytes === "number" ? sizeBytes : byteLength(text);
    if (bytes > MAX_BYTES || byteLength(text) > MAX_BYTES) return { ok: false, errors: [message("Soubor je větší než " + MAX_BYTES + " bajtů.", "The file is larger than " + MAX_BYTES + " bytes.")], lesson: null };
    let data;
    try { data = JSON.parse(text); }
    catch { return { ok: false, errors: [message("Soubor není platný JSON.", "The file is not valid JSON.")], lesson: null }; }
    return validateLesson(data, bytes);
  } catch (error) {
    return { ok: false, errors: [message("Soubor se nepodařilo přečíst. Zůstal odmítnut.", "The file could not be read. It stays rejected.")], lesson: null };
  }
}

export const lessonIO = { MAX_BYTES, LIMITS, TYPES, byteLength, validateLesson, parseLessonText };
