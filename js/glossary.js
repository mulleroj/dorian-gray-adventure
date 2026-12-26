// Deliberately limited to forms attested in the book. Derivatives such as
// comparison, locked and innocence cannot inherit a different part of speech.
const forms = {
  country: ["in the country"],
  "face (verb)": ["face"],
  "doubt (verb)": ["doubt"],
  role: ["role", "roles"],
  excuse: ["excuse", "excuses"],
  observe: ["observe", "observed"],
  hide: ["hide", "hides", "hiding"],
  recognise: ["recognise", "recognises"],
  avoid: ["avoid", "avoided", "avoids"],
  explain: ["explain", "explained"]
};

function fits(term, before, after) {
  switch (term) {
    case "face (verb)": return /^ what you have done\b/i.test(after);
    case "face": return !/^ what you have done\b/i.test(after);
    case "doubt (verb)": return /^ the rumour\b/i.test(after);
    case "doubt": return !/^ the rumour\b/i.test(after);
    case "kind": return !/^ of\b/i.test(after);
    case "excuse": return !/^ himself\b/i.test(after);
    case "reveal": return /\bthe $/i.test(before);
    default: return true;
  }
}

// Match the original string once. A longer phrase owns the whole span.
// Returning offsets also lets the view escape all input, including matched text.
export function glossarySpans(text, terms = []) {
  const keys = new Map();
  for (const term of terms) {
    for (const form of forms[term] ?? [term]) {
      if (!keys.has(form)) keys.set(form, []);
      keys.get(form).push(term);
    }
  }
  if (!keys.size) return [];
  const alternatives = [...keys.keys()].sort((a, b) => b.length - a.length)
    .map(word => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const pattern = new RegExp("(?<![\\p{L}\\p{M}\\p{N}_-])(?:" + alternatives.join("|") + ")(?![\\p{L}\\p{M}\\p{N}_-])", "giu");
  const spans = [];
  for (const match of text.matchAll(pattern)) {
    const start = match.index;
    const end = start + match[0].length;
    const term = keys.get(match[0].toLowerCase())?.find(key => fits(key, text.slice(0, start), text.slice(end)));
    if (term) spans.push({ start, end, term });
  }
  return spans;
}
