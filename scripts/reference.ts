/**
 * Writes the references generated from the code: the CLI's commands and exit codes, and what the MCP server
 * offers, in English (docs/) and Portuguese (docs/pt-BR/), and the server's copy of llms.txt.
 * bun scripts/reference.ts; a test fails while they differ.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { cliReference } from "./reference/cli";
import { mcpReference } from "./reference/mcp";

function at(path: string) {
  return fileURLToPath(new URL(`../${path}`, import.meta.url));
}

export const REFERENCE_FILES: Record<string, () => string> = {
  "docs/cli.md": () => cliReference("en"),
  "docs/pt-BR/cli.md": () => cliReference("pt-BR"),
  "docs/mcp.md": () => mcpReference("en"),
  "docs/pt-BR/mcp.md": () => mcpReference("pt-BR"),
  // The server serves the repository's llms.txt at /llms.txt.
  "apps/web/public/llms.txt": () => readFileSync(at("llms.txt"), "utf8"),
};

export const referencePath = at;

if (import.meta.main) {
  for (const [path, write] of Object.entries(REFERENCE_FILES)) {
    writeFileSync(at(path), write());
    console.log(path);
  }
}
