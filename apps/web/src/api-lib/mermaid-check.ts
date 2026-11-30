import { LastroError } from "@lastro/core";

/**
 * Refuses a diagram whose Mermaid source does not parse, with the parser's own message (line and what it
 * expected), so the agent fixes it now instead of the dashboard showing an error. Mermaid needs a browser for
 * some steps after parsing: only a parse or lexical error counts here.
 */
export async function assertMermaid(source: string): Promise<void> {
  const mermaid = (await import("mermaid")).default;
  try {
    await mermaid.parse(source);
  } catch (error) {
    const message = String((error as Error)?.message ?? error);
    if (/^(Parse|Lexical) error/i.test(message)) throw new LastroError("VALIDATION", `the Mermaid source does not parse: ${message.split("\n").slice(0, 4).join(" ")}`);
  }
}
