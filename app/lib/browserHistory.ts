import { isAccountHistoryItem, type HistoryItem, type HistorySnapshot } from "./history";

const legacyKey = "resume-tailor-history-v1";

function readList<T>(key: string): T[] {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function browserHistory<S extends HistorySnapshot>(scope?: string) {
  type Item = HistoryItem<S>;
  const key = "resume-tailor-history-v2:" + scope;
  const syncedKey = "roleforge-synced-history-v2:" + scope;
  const readItems = (name: string) => readList<Item>(name).filter(item => item && typeof item.id === "string");
  return {
    loadHistory: () => scope ? readItems(key) : [],
    loadSyncedHistoryIds: () => scope ? readList<string>(syncedKey).filter(id => typeof id === "string") : [],
    saveHistory(items: Item[]) {
      if (!scope) return;
      try {
        window.localStorage.setItem(key, JSON.stringify(items.slice(0, 12)));
      } catch {
        // A blocked or full cache must not interrupt the account save.
      }
    },
    saveSyncedHistoryIds(ids: string[]) {
      if (!scope) return;
      try {
        window.localStorage.setItem(syncedKey, JSON.stringify([...new Set(ids)].slice(0, 40)));
      } catch {
        // The saved runs response also supplies these IDs.
      }
    },
    recoverLocal(email: string | undefined, original: string, target: string) {
      // Old local-only runs have no account ID. Never display a list or claim them
      // by filename, initials, partial preview, or an email alone.
      const normalize = (text: string) => text.trim().replace(/\s+/g, " ");
      if (!scope || !email || original.trim().length < 80 || !target.trim()) return [];
      const emails = original.match(/[\w.+-]+@[\w.-]+\.\w+/g) ?? [];
      if (!emails.some(value => value.toLowerCase() === email.toLowerCase())) return [];
      return readItems(legacyKey).filter(item => {
        const snap = item.snapshot as (HistorySnapshot & {
          sourcePreviewText?: string; uploadMeta?: { text_preview_truncated?: boolean };
          jdUrl?: string; jdText?: string; inputMode?: string;
        }) | undefined;
        if (item.saved || item.projectId || item.accountRunId || item.source === "account" ||
            !snap?.result?.tailored_text || snap.uploadMeta?.text_preview_truncated) return false;
        const job = snap.inputMode === "url" ? snap.jdUrl : snap.jdText || snap.jdUrl;
        return typeof snap.sourcePreviewText === "string" && typeof job === "string" &&
          normalize(snap.sourcePreviewText) === normalize(original) && normalize(job) === normalize(target);
      });
    },
    forMerge(current: Item[], saved: Item[]) {
      if (!scope) return [];
      // Server data decides which account runs still exist. A previous browser-wide cache
      // may supplement a verified run, but cannot introduce one or claim an unowned draft.
      const belongs = (item: Item) => !!item.accountRunId && saved.some(run =>
        run.accountRunId === item.accountRunId && run.id === item.id && run.projectId === item.projectId);
      const local = current.filter(item => !isAccountHistoryItem(item) || belongs(item));
      const legacy = readItems(legacyKey).filter(item => belongs(item) && !local.some(entry => entry.id === item.id));
      return [...local, ...legacy];
    },
  };
}
