import type { SavedHistoryItem } from "./supabase/savedProjects";

export const PROJECT_FILTERS = ["All", "Active", "Tailored", "Ready", "Follow-up", "Archived"] as const;
export type ProjectFilter = typeof PROJECT_FILTERS[number];

export function latestProjects(runs: SavedHistoryItem[]) {
  const projects = new Map<string, SavedHistoryItem>();
  for (const run of [...runs].sort((a, b) => b.createdAt.localeCompare(a.createdAt))) {
    const key = run.projectId || run.accountRunId || run.id;
    if (!projects.has(key)) projects.set(key, run);
  }
  return [...projects.values()];
}

export function matchesProjectFilter(run: SavedHistoryItem, filter: ProjectFilter) {
  if (filter === "All") return true;
  if (filter === "Active") return run.applicationStatus !== "archived";
  return run.applicationStatus === ({ Tailored: "tailored", Ready: "exported", "Follow-up": "active", Archived: "archived" } as const)[filter];
}

export function projectResumeText(run: SavedHistoryItem) {
  const result = run.snapshot?.result;
  const text = result && typeof result === "object" ? (result as Record<string, unknown>).tailored_text : undefined;
  return typeof text === "string" ? text.trim() : "";
}

export function projectDate(value: string) {
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }) : "Date unavailable";
}

export type ProjectOrder = "recent" | "oldest" | "title" | "fit";

export function projectResults(projects: SavedHistoryItem[], query: string, filter: ProjectFilter, order: ProjectOrder) {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  return projects.filter(run => {
    const words = [run.projectTitle, run.filename, run.roleHint].join(" ").toLowerCase();
    return matchesProjectFilter(run, filter) && terms.every(term => words.includes(term));
  }).sort((a,b) => {
    if (order === "title") return (a.projectTitle || a.filename).localeCompare(b.projectTitle || b.filename);
    if (order === "fit") return b.score - a.score;
    return order === "oldest" ? a.createdAt.localeCompare(b.createdAt) : b.createdAt.localeCompare(a.createdAt);
  });
}

// Consume duplicates individually. Moving a line does not change its wording.
export function changedLines(before: string, after: string) {
  const lines = (value: string) => value.split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  function difference(from: string[], to: string[]) {
    const counts = new Map<string, number>();
    for (const line of to) counts.set(line, (counts.get(line) ?? 0) + 1);
    return from.filter(line => {
      const count = counts.get(line) ?? 0;
      if (!count) return true;
      counts.set(line, count - 1);
      return false;
    });
  }
  const older = lines(before), newer = lines(after);
  return { removed: difference(older, newer), added: difference(newer, older) };
}
