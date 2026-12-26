import { promptFor } from "../reading-activity-engine.js";

// A6 has no independent wording for B7 or B9. These are classroom tasks,
// never a claim about an earlier response or the prompt a student saw.
const independent = {
  B7: {
    A2: "What idea does Dorian like now? Point to one sentence.",
    B1: "How does Dorian use a beautiful idea now? Find a line to support your view.",
    B2: "Use two details to explain what a beautiful idea lets Dorian do. How else might you read them?"
  },
  B9: {
    A2: "What can people see? Find a sentence about the portrait.",
    B1: "Compare what people see with one detail in the portrait. What remains uncertain?",
    B2: "Use two details to compare public appearance and the portrait. What could the difference mean?"
  }
};
export function classroomPrompt(item, level, hasPrior = false) {
  if (!item) return "";
  return promptFor(item, level, hasPrior) || independent[item.id]?.[level] || "";
}
