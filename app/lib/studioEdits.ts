// Compare complete sections. Moving a bullet must never offer two independent
// "remove" and "insert" choices that can drop it, or put it on the wrong job.
const heading = /^(summary|professional summary|profile|objective|(?:professional |work |relevant )?experience|employment(?: history)?|education|(?:technical |core )?skills|(?:selected |personal )?projects|certifications|languages|awards|volunteer experience):?$/i;
export type Passage = { section: string; before: string; after: string };
export type Choice = "apply" | "keep" | { custom: string };

function sections(text: string) {
  const parts = [{ name: "Introduction", rows: [] as string[] }];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const label = line.trim().match(heading)?.[1];
    if (label) parts.push({ name: label.toLowerCase(), rows: [] });
    parts[parts.length - 1].rows.push(line);
  }
  return parts.map(({ name, rows }) => ({ section: name, text: rows.join("\n") }));
}

export function passages(original: string, tailored: string, truncated = false): Passage[] {
  if (!tailored || !original.trim() || truncated) return [{ section: "Resume", before: tailored, after: tailored }];
  const a = sections(original);
  const b = sections(tailored);
  // If the structure changed, choose the whole version rather than guessing
  // how a missing heading or a reassigned paragraph maps onto the original.
  if (a.length !== b.length || a.some((part, i) => part.section !== b[i].section)) {
    return [{ section: "Resume", before: original, after: tailored }];
  }
  return b.flatMap((part, i) => {
    const group = { section: part.section, before: a[i].text, after: part.text };
    const old = group.before.split("\n");
    const next = group.after.split("\n");
    // Only split independent, aligned bullet rewrites. Reorders or changed
    // job boundaries stay atomic, even when the section lengths match.
    const bullet = /^\s*[-*•]\s+/;
    const tokens = (s: string) => s.toLowerCase().match(/[\p{L}\d]{3,}/gu) ?? [];
    const overlap = (s: string, t: string) => {
      const words = new Set(tokens(t));
      return tokens(s).filter(word => words.has(word)).length;
    };
    if (old.length !== next.length || old.length > 80 || old.some((s, j) => {
      if (s === next[j]) return false;
      if (!bullet.test(s) || !bullet.test(next[j])) return true;
      const strength = overlap(s, next[j]);
      return strength < 2 || old.some((t, k) => j !== k && bullet.test(t) && overlap(t, next[j]) >= strength);
    })) return [group];
    return old.map((before, j) => ({ section: part.section, before, after: next[j] }));
  });
}

export function changedPassages(parts: Passage[]) {
  return parts.flatMap(({before, after}, i) => before.trim().replace(/\s+/g," ") === after.trim().replace(/\s+/g," ") ? [] : [i]);
}

export function chosen(p: Passage, decision?: Choice) {
  return typeof decision === "object" ? decision.custom : decision === "keep" ? p.before : p.after;
}

export function reviewedText(parts: Passage[], decisions: (Choice | undefined)[]) {
  const edits = changedPassages(parts);
  return parts.map((p, index) => chosen(p, decisions[edits.indexOf(index)])).join("\n");
}

export function excerpt(from: string, to: string) {
  const before = from.split("\n");
  const after = to.split("\n");
  let first = 0;
  let last = 0;
  while (first < Math.min(before.length, after.length) && before[first].trim() === after[first].trim()) first++;
  while (last < Math.min(before.length, after.length) - first &&
      before[before.length - 1 - last].trim() === after[after.length - 1 - last].trim()) last++;
  return {
    old: before.slice(first, before.length - last).join("\n").trim(),
    next: after.slice(first, after.length - last).join("\n").trim(),
  };
}
