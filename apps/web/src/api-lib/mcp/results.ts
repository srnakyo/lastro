/**
 * A tool's answer for the client: structured, for clients that read it as data, and the same JSON as text, for
 * those that do not. A list is given as { items }, since structured content is always an object.
 */
export function toolResult(result: unknown) {
  const structured = Array.isArray(result) ? { items: result } : typeof result === "object" && result !== null ? (result as Record<string, unknown>) : { value: result ?? null };
  return { content: [{ type: "text", text: JSON.stringify(result, null, 2) }], structuredContent: structured };
}

/** A tool that failed: the agent reads why and can try again, the call itself did not fail. */
export const toolError = (message: string) => ({ content: [{ type: "text", text: message }], isError: true });
