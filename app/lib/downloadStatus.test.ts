import assert from "node:assert/strict";
import test from "node:test";

import { downloadStatusFromHead, readyDownloadStatus } from "./downloadStatus";

test("marks a newly persisted export as ready without another network check", () => {
  assert.deepEqual(readyDownloadStatus("pdf"), {
    state: "ready",
    message: "PDF download is ready",
  });
});

test("marks successful download checks as ready", () => {
  assert.deepEqual(downloadStatusFromHead("pdf", 200), {
    state: "ready",
    message: "PDF download is ready",
  });
});

test("explains premium-gated restored downloads", () => {
  assert.deepEqual(downloadStatusFromHead("docx", 402), {
    state: "unavailable",
    message: "DOCX download requires an active Premium plan. Switch to PDF or reopen Premium to use this file.",
  });
});

test("explains account and link problems without calling them expired", () => {
  assert.deepEqual(downloadStatusFromHead("pdf", 401), {
    state: "unavailable",
    message: "Sign in again to download this PDF export.",
  });
  assert.deepEqual(downloadStatusFromHead("docx", 403), {
    state: "unavailable",
    message: "This DOCX export is not available for this account.",
  });
  assert.deepEqual(downloadStatusFromHead("txt", 400), {
    state: "unavailable",
    message: "This TXT download link is invalid. Create a fresh export.",
  });
  assert.deepEqual(downloadStatusFromHead("pdf", 503), {
    state: "unavailable",
    message: "PDF downloads are temporarily unavailable. Try again in a moment.",
  });
});

test("keeps expired or missing downloads distinct from premium gates", () => {
  assert.deepEqual(downloadStatusFromHead("txt", 404), {
    state: "expired",
    message: "Your previous TXT link expired. You can create a fresh file from this draft.",
  });
});

test("only missing or gone links offer expired file recovery", () => {
  for (const status of [404, 410]) assert.equal(downloadStatusFromHead("pdf", status).state, "expired");
  for (const status of [400, 401, 402, 403, 429, 500, 503]) {
    const result = downloadStatusFromHead("pdf", status);
    assert.equal(result.state, "unavailable");
    assert.doesNotMatch(result.message, /expired/);
  }
});
