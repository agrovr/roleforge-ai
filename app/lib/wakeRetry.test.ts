import assert from "node:assert/strict";
import test from "node:test";
import { checkWithWakeRetry } from "./wakeRetry";
import { readApiError } from "./workflowErrors";

test("a slow wake gets one fresh attempt after timeout", async () => {
  let count = 0;
  let retries = 0;
  const status = await checkWithWakeRetry(async signal => {
    if (++count === 1) await new Promise((_, reject) => signal.addEventListener("abort", () => reject(new Error())));
    assert.equal(signal.aborted, false);
    return "ready";
  }, new AbortController().signal, () => retries++, 5);
  assert.deepEqual([status, count, retries], ["ready", 2, 1]);
});

test("readiness retries only transient failures and stops at two", async () => {
  for (const response of ["retry", "unavailable"] as const) {
    let calls = 0;
    const status = await checkWithWakeRetry(async () => { calls++; return response; }, new AbortController().signal, () => {});
    assert.equal(status, "unavailable");
    assert.equal(calls, response === "retry" ? 2 : 1);
  }
});

test("leaving Studio cancels the probe without a restart", async () => {
  const parent = new AbortController();
  const status = await checkWithWakeRetry(async signal => {
    parent.abort();
    assert.ok(signal.aborted);
    return "ready";
  }, parent.signal, () => assert.fail());
  assert.equal(status, "unavailable");
});

test("capacity and unverified responses have distinct safe recovery copy", async () => {
  for (const code of ["ai_capacity", "ai_unverified"]) {
    const error = await readApiError(Response.json({error: {code, message: "private data"}}), "fallback");
    assert.match(error.message, code === "ai_capacity" ? /busy/ : /verify/);
    assert.match(error.message, /use a run/);
    assert.doesNotMatch(error.message, /private data/);
  }
});
