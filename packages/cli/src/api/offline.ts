/** Network failures that mean the server is not there (down, restarting, unreachable), not that it said no. */
// Node's codes, then Bun's (its fetch fails with an Error whose code names the failure).
const DOWN = new Set([
  "ECONNREFUSED", "ECONNRESET", "ENOTFOUND", "EHOSTUNREACH", "ETIMEDOUT", "UND_ERR_SOCKET", "UND_ERR_CONNECT_TIMEOUT", "EAI_AGAIN",
  "ConnectionRefused", "ConnectionClosed", "FailedToOpenSocket",
]);

/** Whether a fetch error means the server did not answer at all. */
export function serverDown(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  const cause = (error as Error & { cause?: { code?: string } }).cause;
  if (cause?.code && DOWN.has(cause.code)) return true;
  const code = (error as Error & { code?: string }).code;
  if (code && DOWN.has(code)) return true;
  // fetch says only "fetch failed" when it could not connect.
  return error.name === "TypeError" && /fetch failed|Unable to connect|ConnectionRefused/i.test(error.message);
}

/** Whether a server URL runs on this machine, so the CLI may start it. */
export function isLocal(url: string): boolean {
  try {
    return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(new URL(url).hostname);
  } catch {
    return false;
  }
}
