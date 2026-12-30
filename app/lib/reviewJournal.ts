import type { Choice, Passage } from "./studioEdits";

type Step = { at: number; choice: Choice };
export type Journal = { steps: Step[]; cursor: number };
export const initial: Journal = { steps: [], cursor: 0 };

export function record(log: Journal, at: number, choice: Choice): Journal {
  return { steps: [...log.steps.slice(0, log.cursor), { at, choice }], cursor: log.cursor + 1 };
}

export function decisions(log: Journal, count: number) {
  const choices = Array<Choice | undefined>(count).fill(undefined);
  for (const { at, choice } of log.steps.slice(0, log.cursor)) choices[at] = choice;
  return choices;
}

export function reviewKey(scope?: string, id?: string) {
  return scope && id && scope !== "offline"
    ? "roleforge-review-v1:" + encodeURIComponent(scope) + ":" + encodeURIComponent(id) : "";
}

export function clearReview(scope: string | undefined, id: string) {
  const key = reviewKey(scope, id);
  try {
    if (key) window.localStorage.removeItem(key);
    return true;
  } catch { return false; }
}

// A run can be re-imported or parsed differently after an update. Never apply
// decisions by position unless the exact source, draft and split still match.
export async function revision(parts: Passage[]) {
  const bytes = new TextEncoder().encode(JSON.stringify(parts));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", bytes)),
    n => n.toString(16).padStart(2, "0")).join("");
}

export function readJournal(value: string | null, version: string, count: number): Journal {
  if (!value) return initial;
  const obj = JSON.parse(value);
  if (obj?.version !== version || !Array.isArray(obj.steps) ||
      !Number.isInteger(obj.cursor) || obj.cursor < 0 || obj.cursor > obj.steps.length ||
      !obj.steps.every((step: Step) => Number.isInteger(step?.at) && step.at >= 0 && step.at < count &&
        (step.choice === "apply" || step.choice === "keep" ||
         (typeof step.choice?.custom === "string" && step.choice.custom.trim() && step.choice.custom.length <= 60000)))) {
    throw new Error("This review belongs to another draft.");
  }
  return { steps: obj.steps, cursor: obj.cursor };
}

export function storeJournal(storage: Pick<Storage, "getItem" | "setItem">, key: string,
                             version: string, previous: string | null, log: Journal) {
  if (!key || !version || storage.getItem(key) !== previous) throw new Error("Review changed elsewhere");
  const next = JSON.stringify({ version, ...log });
  if (next.length > 200000) throw new Error("Review too large for this device");
  storage.setItem(key, next);
  return next;
}

// Only show an exact excerpt from the submitted posting. Never treat a URL
// or a later change to the inputs as evidence for an earlier run.
export function jobEvidence(job: string, change: string) {
  const words = new Set(change.toLowerCase().match(/[\p{L}\p{N}+#-]{4,}/gu) ?? []);
  const ignore = new Set("with your from about their have that this they work will through into other more than strong experience using team teams skills".split(" "));
  let best = 0;
  let quote = "";
  for (const sentence of job.split(/[\r\n]+|(?<=[.!?])\s+/)) {
    const line = sentence.trim().replace(/^[-•*]\s*/, "");
    if (line.length < 18 || line.length > 240 || /https?:\/\//i.test(line)) continue;
    const matches = new Set((line.toLowerCase().match(/[\p{L}\p{N}+#-]{4,}/gu) ?? [])
      .filter(word => words.has(word) && !ignore.has(word)));
    if (matches.size > best) { quote = line; best = matches.size; }
  }
  return quote;
}

export function guidance(section: string, before: string, after: string) {
  const numbers = (s: string): string[] => s.match(/\d+(?:[.,]\d+)*%?/g) ?? [];
  const added = numbers(after).find(n => !numbers(before).includes(n));
  if (added) return ["Verify the numbers", "The new wording includes “" + added + "”. Confirm it against your records before applying this edit."];
  if (numbers(before).some(n => !numbers(after).includes(n)))
    return ["Check the details", "A number from the original is missing. Keep any dates, quantities or results that help explain your work."];
  if (!after) return ["Check the removal", "Make sure the removed lines do not contain a qualification or accomplishment you want to keep."];
  if (/skills/.test(section)) return ["Check your skills", "Keep only tools you’ve used and skills you can demonstrate in an interview."];
  if (/summary|profile|objective/.test(section)) return ["Refine your introduction", "Check that the opening describes your actual experience and names the work most relevant to this role."];
  const lines = (value: string) => value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  const original = lines(before);
  const edited = lines(after);
  if (original.length > 1 && original.length === edited.length &&
      original.some((line, index) => line !== edited[index]) &&
      original.sort().join("\n") === edited.sort().join("\n")) {
    return ["Check the order", "These lines changed places. Lead with the example that best matches the role."];
  }
  if (numbers(after).length && after.search(/\d/) < before.search(/\d/))
    return ["Put the result first", "The new version brings your numbers forward. Check that the outcome is still tied to the right responsibility."];
  if (after.length < before.length * .82)
    return ["Make every word count", "The shorter wording is easier to scan. Check that it still explains what you did and the result."];
  return ["Review the wording", "Compare your responsibilities and results. Keep the original or rewrite anything that overstates your contribution."];
}

// Quote a responsibility, rather than suggesting company names or arbitrary
// tokens as skills. A bare URL cannot establish the wording of a requirement.
export function jobRequirement(job: string, missing: string[]) {
  const sentences = job.split(/[\r\n]+|(?<=[.!?])\s+/).map(s => s.trim().replace(/^[-•*]\s*/, ""));
  const terms = missing.map(s => s.trim().toLowerCase()).filter(s => s.length >= 2);
  let score = 0;
  let best = "";
  for (const line of sentences) {
    if (line.length < 24 || line.length > 200 || /https?:\/\/|@|^.{1,75}\s(?:at|@)\s.{1,70}$/i.test(line) ||
        /(?:equal opportunity|apply now|compensation|benefits|salary|about us|privacy policy)/i.test(line)) continue;
    const words = " " + line.toLowerCase().replace(/[^\p{L}\p{N}+#]+/gu, " ") + " ";
    const matches = terms.filter(t => words.includes(" " + t + " ")).length;
    if (matches > score) { best = line; score = matches; }
  }
  return best;
}
