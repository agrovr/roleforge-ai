import assert from "node:assert/strict";
import test from "node:test";
import { readSavedDownload } from "./recoverDownload";

const url = "/api/workflow/download/draft.pdf";
const attachment = () => new Response("PDF", { headers: { "Content-Disposition": "attachment" } });
test("ready links preserve the existing file", async () => {
  const result = await readSavedDownload(url, "pdf", async () => { throw new Error("unexpected call"); }, async () => attachment());
  assert.equal(result?.filename, "draft.pdf");
});
for (const status of [404, 410]) test("recreate expired downloads exactly once for " + status, async () => {
  let count = 0;
  const result = await readSavedDownload(url, "pdf", async () => {
    count++;
    return url.replace("draft", "new");
  }, async link => link === url ? new Response(null, {status}) : attachment());
  assert.equal(result?.filename, "new.pdf");
  assert.equal(count, 1);
});
for (const status of [401, 402, 403, 429, 500]) test("no regeneration on " + status, async () => {
  let rebuilt = false;
  await assert.rejects(readSavedDownload(url, "pdf", async () => {
    rebuilt = true;
    return url;
  }, async () => new Response(null, {status})));
  assert.equal(rebuilt, false);
});
test("invalid URLs and format mismatches never fetch", async () => {
  for (const u of ["https://example.org/file.pdf", url + "%", url + ".txt"]) {
    await assert.rejects(readSavedDownload(u, "pdf", async () => url, async () => { throw new Error("unexpected call"); }), /Invalid download/);
  }
});
