import { describe, expect, it } from "bun:test";
import { readFileSync } from "node:fs";
import { buildProgram } from "../../packages/cli/src/program";
import { toolList } from "../../apps/web/src/api-lib/mcp/catalog";
import { REFERENCE_FILES, referencePath } from "../../scripts/reference";

describe("the CLI and MCP references are written from the code (REQ-JS0N2)", () => {
  it("are committed as the code writes them, in English and Portuguese (bun scripts/reference.ts)", () => {
    for (const [path, write] of Object.entries(REFERENCE_FILES)) expect(readFileSync(referencePath(path), "utf8")).toBe(write());
  });

  it("name every command and every MCP tool", () => {
    const cli = readFileSync(referencePath("docs/cli.md"), "utf8");
    for (const command of buildProgram().commands) expect(cli).toContain(`### \`lastro ${command.name()}\``);
    const mcp = readFileSync(referencePath("docs/pt-BR/mcp.md"), "utf8");
    for (const tool of toolList()) expect(mcp).toContain(`### \`${tool.name}\``);
  });
});
