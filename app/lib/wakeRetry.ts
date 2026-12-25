type Readiness = "ready" | "unavailable";

// Only retry the idempotent readiness probe. Never replay uploads or generation.
export async function checkWithWakeRetry(
  probe: (signal: AbortSignal) => Promise<Readiness | "retry">,
  parent: AbortSignal,
  onRetry: () => void,
  timeoutMs = 14000,
): Promise<Readiness> {
  for (let attempt = 0; attempt < 2 && !parent.aborted; attempt++) {
    const controller = new AbortController();
    const cancel = () => controller.abort();
    parent.addEventListener("abort", cancel, { once: true });
    const timer = setTimeout(cancel, timeoutMs);
    try {
      const result = await probe(controller.signal);
      if (parent.aborted) return "unavailable";
      if (result !== "retry") return result;
    } catch {
      if (parent.aborted) return "unavailable";
    } finally {
      clearTimeout(timer);
      parent.removeEventListener("abort", cancel);
    }
    if (!attempt && !parent.aborted) onRetry();
  }
  return "unavailable";
}
