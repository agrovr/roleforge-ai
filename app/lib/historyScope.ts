import { createHash } from "node:crypto";

// The short display reference is not unique. Avoid storing an email or raw user ID in a key.
// This identifier partitions UI state. Authorization still comes from the authenticated session.
export function historyScope(userId: string) {
  return createHash("sha256").update("roleforge:history:" + userId).digest("hex");
}
