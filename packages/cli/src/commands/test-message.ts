/**
 * A failing test's message on one line, as the terminal prints it: its lines joined, so the "Expected" and
 * "Received" a runner writes under the assertion show next to it.
 */
export const messageLine = (message: string | null, max = 240) =>
  (message ?? "").split("\n").map((l) => l.trim()).filter(Boolean).join(" · ").slice(0, max);
