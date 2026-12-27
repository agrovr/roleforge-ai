import assert from "node:assert/strict";
import test from "node:test";
import { browserHistory } from "./browserHistory";
import { historyScope } from "./historyScope";
import type { HistoryItem } from "./history";

const run: HistoryItem = {
  id: "example", createdAt: "2026-12-25", mode: "balanced", filename: "Example.txt",
  score: 80, roleHint: "Account Executive", downloadUrl: "#", source: "local",
};
const saved = { ...run, accountRunId: "saved-a", projectId: "project-a", saved: true };

test("Studio history isolates accounts even when display references match", (t) => {
  const values = new Map<string, string>();
  const storage = {
    getItem: (key: string) => values.get(key),
    setItem: (key: string, data: string) => values.set(key, data),
  };
  Object.defineProperty(globalThis, "window", { value: { localStorage: storage }, configurable: true });
  t.after(() => { Reflect.deleteProperty(globalThis, "window"); });
  const a = browserHistory(historyScope("example-123456"));
  const b = browserHistory(historyScope("other-123456"));
  const unknown = browserHistory();
  const old = JSON.stringify([saved, { ...run, id: "unowned" }]);
  values.set("resume-tailor-history-v1", old);
  assert.deepEqual(b.loadHistory(), []);
  assert.deepEqual(b.forMerge([], []), []);
  assert.deepEqual(b.forMerge([], [{ ...saved, projectId: "project-b" }]), []);
  assert.deepEqual(b.forMerge([], [{ ...saved, accountRunId: "saved-b" }]), []);
  assert.deepEqual(a.forMerge([], [saved]), [saved]);
  a.saveHistory([run]);
  a.saveSyncedHistoryIds(["saved-a"]);
  assert.deepEqual(b.loadHistory(), []);
  assert.deepEqual(b.loadSyncedHistoryIds(), []);
  b.saveHistory([saved]);
  assert.deepEqual(b.forMerge(b.loadHistory(), []), []);
  assert.deepEqual(a.forMerge(a.loadHistory(), []), [run]);
  assert.deepEqual(a.loadSyncedHistoryIds(), ["saved-a"]);
  unknown.saveHistory([run]);
  assert.deepEqual(unknown.loadHistory(), []);
  assert.equal(values.get("resume-tailor-history-v1"), old);
  const original = "Alex Sample\nalex@example.com\n" + "Design research and application development. ".repeat(2);
  const local = { ...run, snapshot: { result: { tailored_text: original }, sourcePreviewText: original, jdText: "Engineer" } };
  values.set("resume-tailor-history-v1", JSON.stringify([local, {...local, projectId: "someone"},
    {...local, snapshot: {...local.snapshot, uploadMeta: {text_preview_truncated:true}}}]));
  assert.deepEqual(a.recoverLocal("alex@example.com", original, "Engineer"), [local]);
  assert.deepEqual(a.recoverLocal("alex@example.com", original, "Manager"), []);
  assert.deepEqual(b.recoverLocal("other@example.com", original, "Engineer"), []);
  assert.deepEqual(unknown.recoverLocal("alex@example.com", original, "Engineer"), []);
  storage.setItem = () => { throw new Error("quota"); };
  assert.doesNotThrow(() => a.saveHistory([run]));
  assert.doesNotThrow(() => a.saveSyncedHistoryIds([]));
});
