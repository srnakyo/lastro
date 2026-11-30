import { describe, expect, it } from "bun:test";
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { changedByCommand, dirtyFingerprints, mentions } from "../../packages/cli/src/hooks/changed-files";
import { declaredRequirement } from "../../packages/cli/src/hooks/declared";
import { HookState } from "../../packages/cli/src/hooks/state";

const git = (cwd: string, ...args: string[]) => execFileSync("git", ["-c", "user.email=t@t.test", "-c", "user.name=t", ...args], { cwd, stdio: "ignore" });

function repo() {
  const root = mkdtempSync(join(tmpdir(), "lastro-touch-"));
  git(root, "init", "-q");
  mkdirSync(join(root, "backend", "cifra"), { recursive: true });
  mkdirSync(join(root, "front", "src"), { recursive: true });
  writeFileSync(join(root, "backend", "cifra", "cifra.go"), "package cifra\n");
  writeFileSync(join(root, "front", "src", "main.tsx"), "export {}\n");
  writeFileSync(join(root, "gone.go"), "package gone\n");
  git(root, "add", ".");
  git(root, "commit", "-qm", "start");
  return root;
}

describe("the files a shell command changed", () => {
  it("are those it names whose content changed while it ran, not what another agent changed meanwhile", () => {
    const root = repo();
    writeFileSync(join(root, "front", "src", "main.tsx"), "export const before = 1;\n");
    const before = dirtyFingerprints(root);
    expect(Object.keys(before)).toEqual(["front/src/main.tsx"]);
    // The command rewrites cifra.go and deletes gone.go; meanwhile another agent edits main.tsx and adds a file.
    writeFileSync(join(root, "backend", "cifra", "cifra.go"), "package cifra // rotated\n");
    rmSync(join(root, "gone.go"));
    writeFileSync(join(root, "front", "src", "main.tsx"), "export const other = 2;\n");
    writeFileSync(join(root, "front", "src", "Header.astro"), "<header/>\n");
    const command = "sed -i 's/x/y/' backend/cifra/cifra.go && rm ./gone.go && ls front/src";
    expect(changedByCommand(root, before, command, root)).toEqual(["backend/cifra/cifra.go", "gone.go"]);
  });

  it("finds a file by its path from the repository, from the command's folder, absolute, or a tail of it", () => {
    const root = "/repo";
    expect(mentions("gofmt -w backend/cifra/cifra.go", "backend/cifra/cifra.go", root, root)).toBe(true);
    expect(mentions("gofmt -w cifra/cifra.go", "backend/cifra/cifra.go", root, "/repo/backend")).toBe(true);
    expect(mentions("python3 - <<'X'\np='/repo/backend/cifra/cifra.go'\nX", "backend/cifra/cifra.go", root, root)).toBe(true);
    expect(mentions("cd backend && gofmt -w cifra.go", "backend/cifra/cifra.go", root, root)).toBe(false);
    expect(mentions("cat src/main.tsx", "front/src/main.tsx", root, root)).toBe(true);
    expect(mentions("go test ./...", "backend/cifra/cifra.go", root, root)).toBe(false);
  });

  it("is nothing outside git", () => {
    const dir = mkdtempSync(join(tmpdir(), "lastro-nogit-"));
    expect(dirtyFingerprints(dir)).toEqual({});
    expect(changedByCommand(dir, {}, "touch a.go", dir)).toEqual([]);
  });
});

describe("the requirement each agent works on", () => {
  it("is the one it declared, by the CLI or lastro_start, and nothing else", () => {
    expect(declaredRequirement({ tool_name: "Bash", tool_input: { command: "lastro req work req-0wmb6 && go test ./..." } })).toBe("REQ-0WMB6");
    expect(declaredRequirement({ tool_name: "Bash", tool_input: { command: "lastro req start REQ-AAAA1" } })).toBe("REQ-AAAA1");
    expect(declaredRequirement({ tool_name: "Bash", tool_input: { command: "lastro req show REQ-AAAA1" } })).toBeNull();
    expect(declaredRequirement({ tool_name: "mcp__plugin_lastro_lastro__lastro_start", tool_input: { code: "REQ-41C7J" } })).toBe("REQ-41C7J");
    expect(declaredRequirement({ tool_name: "mcp__lastro__lastro_get_requirement", tool_input: { code: "REQ-41C7J" } })).toBeNull();
    expect(declaredRequirement({ tool_name: "mcp__lastro__lastro_start", tool_input: { code: 7 } })).toBeNull();
  });

  it("is kept per agent: a subagent's does not move another's, and the main agent falls back to the repository's", () => {
    const state = new HookState(mkdtempSync(join(tmpdir(), "lastro-state-")));
    expect(state.current()).toBeNull();
    state.setCurrent("REQ-AAAA1");
    expect(state.current()).toBe("REQ-AAAA1");
    expect(state.current("agent-front")).toBeNull();
    state.setCurrentFor("agent-front", "REQ-41C7J");
    state.setCurrentFor(null, "REQ-0WMB6");
    state.setCurrent("REQ-BBBB2");
    expect(state.current("agent-front")).toBe("REQ-41C7J");
    expect(state.current()).toBe("REQ-0WMB6");
    state.keepSnapshot("toolu_1", { "a.go": "x" });
    expect(state.takeSnapshot("toolu_1")).toEqual({ "a.go": "x" });
    expect(state.takeSnapshot("toolu_1")).toBeNull();
  });
});
