import { describe, expect, it } from "bun:test";
import { contextText, TOOLBOX, type AgentContext } from "../../packages/cli/src/hooks/context-text";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { guardToolCall, touchedFile } from "../../packages/cli/src/hooks/guard";
import { HookState } from "../../packages/cli/src/hooks/state";
import { lineHash } from "../../packages/runner/src/test-blocks";
import { gateKey, stopDecision, gatesForStop } from "../../packages/cli/src/hooks/stop";

const ROOT = "/repo";
const call = (tool_name: string, tool_input: Record<string, unknown>) => ({ tool_name, tool_input, cwd: "/repo/src" });
const LOCKED = [{ file: "tests/discount.test.ts", criteria: ["REQ-K7Q2M AC-1"] }];

describe("pre-tool-use guard", () => {
  it("lets every shell command through: no workflow command is a person's", () => {
    for (const command of ["lastro approve REQ-K7Q2M", "cd x && lastro decision confirm DEC-AB123", "lastro unlock REQ-49C1W", "lastro answer Q-AB123 'por tenant'", "lastro verify REQ-K7Q2M"]) {
      expect(guardToolCall(call("Bash", { command }), ROOT, [])).toEqual({ allow: true });
    }
  });

  it("refuses edits to the .lastro/ export but not to its .out folder", () => {
    expect(guardToolCall(call("Edit", { file_path: "/repo/.lastro/requirements/REQ-K7Q2M.yml" }), ROOT, [])).toMatchObject({ allow: false });
    expect(guardToolCall(call("Write", { file_path: "../.lastro/.out/x.json" }), ROOT, [])).toEqual({ allow: true });
  });

  it("refuses edits to tests of locked criteria, resolving relative paths from the cwd", () => {
    const verdict = guardToolCall(call("Edit", { file_path: "../tests/discount.test.ts" }), ROOT, LOCKED);
    expect(verdict).toMatchObject({ allow: false });
    expect(verdict.allow ? "" : verdict.reason).toContain("REQ-K7Q2M AC-1");
    expect(guardToolCall(call("Edit", { file_path: "/repo/src/discount.ts" }), ROOT, LOCKED)).toEqual({ allow: true });
  });

  it("lets a file with tests sealed on their own lines take a new test, and refuses an edit to a sealed test's lines", () => {
    const file = 'describe("discount", () => {\n  it("60 seats", () => {\n    expect(price(60)).toBe(8);\n  });\n});\n';
    const sealed = ['  it("60 seats", () => {', "    expect(price(60)).toBe(8);", "  });"].map(lineHash);
    const locked = [{ file: "tests/discount.test.ts", criteria: ["REQ-K7Q2M AC-1"], tests: [{ ref: "tests/discount.test.ts::60 seats", block: true, lines: sealed }] }];
    const read = () => file;
    const added = call("Edit", { file_path: "/repo/tests/discount.test.ts", old_string: "});\n", new_string: '  it("61 seats", () => {\n    expect(price(61)).toBe(8);\n  });\n});\n' });
    expect(guardToolCall(added, ROOT, locked, read)).toEqual({ allow: true });
    const weakened = guardToolCall(call("Edit", { file_path: "/repo/tests/discount.test.ts", old_string: "toBe(8)", new_string: "toBeDefined()" }), ROOT, locked, read);
    expect(weakened).toMatchObject({ allow: false });
    expect(weakened.allow ? "" : weakened.reason).toContain("the sealed tests 60 seats");
    // A whole-file seal from before still refuses any edit, until a verify turns it into a seal of the test's lines.
    const fileSeal = [{ file: "tests/discount.test.ts", criteria: ["REQ-K7Q2M AC-1"], tests: [{ ref: "tests/discount.test.ts::60 seats", block: false, lines: sealed }] }];
    expect(guardToolCall(added, ROOT, fileSeal, read)).toMatchObject({ allow: false });
  });

  it("reads the file from disk, and checks a Write and a MultiEdit the same way", () => {
    const root = mkdtempSync(join(tmpdir(), "lastro-guard-"));
    mkdirSync(join(root, "tests"));
    const content = 'it("60 seats", () => {\n  expect(price(60)).toBe(8);\n});\n';
    writeFileSync(join(root, "tests", "discount.test.ts"), content);
    const sealed = ['it("60 seats", () => {', "  expect(price(60)).toBe(8);", "});"].map(lineHash);
    const locked = [{ file: "tests/discount.test.ts", criteria: ["REQ-K7Q2M AC-1"], tests: [{ ref: "tests/discount.test.ts::60 seats", block: true, lines: sealed }] }];
    const at = (tool: string, input: Record<string, unknown>) => ({ tool_name: tool, tool_input: { file_path: join(root, "tests", "discount.test.ts"), ...input }, cwd: root });
    expect(guardToolCall(at("Edit", { old_string: "});\n", new_string: '});\nit("61 seats", () => {});\n' }), root, locked)).toEqual({ allow: true });
    expect(guardToolCall(at("Write", { content: `${content}it("61", () => {});\n` }), root, locked)).toEqual({ allow: true });
    expect(guardToolCall(at("Write", { content: "" }), root, locked)).toMatchObject({ allow: false });
    expect(guardToolCall(at("MultiEdit", { edits: [{ old_string: "toBe(8)", new_string: "toBe(9)" }] }), root, locked)).toMatchObject({ allow: false });
    expect(guardToolCall(at("Edit", { old_string: "not in the file", new_string: "x" }), root, locked)).toMatchObject({ allow: false });
  });

  it("reports the touched file relative to the repository", () => {
    expect(touchedFile(call("MultiEdit", { file_path: "discount.ts" }), ROOT)).toBe("src/discount.ts");
    expect(touchedFile(call("Bash", { command: "ls" }), ROOT)).toBeNull();
  });
});

describe("stop decision", () => {
  const red = { "REQ-A": { pass: false, status: "building", agentCanFix: ["unit failed"], askDev: [] } };
  it("blocks while the agent can fix a requirement in building", () => {
    const verdict = stopDecision(red, 0, 3, null);
    expect(verdict).toMatchObject({ stop: false });
    expect(verdict.stop ? "" : verdict.reason).toContain("REQ-A: unit failed");
  });
  it("lists an item many requirements share once, with how many it holds, and caps each requirement's own items", () => {
    const lint = ["lint failed", "lint: erros_test.go:37 staticcheck QF1001: could apply De Morgan's law"];
    const gates = Object.fromEntries(Array.from({ length: 30 }, (_, i) => [`REQ-${String(i).padStart(5, "0")}`, { pass: false, status: "building", askDev: [], agentCanFix: [...lint, `own item ${i}`, "a", "b", "c", "d"].slice(0, i === 0 ? 7 : 3) }]));
    const verdict = stopDecision(gates, 0, 3, null);
    const reason = verdict.stop ? "" : verdict.reason;
    expect(reason).toContain("Lastro gate is red for 30 requirements you are building:");
    expect(reason).toContain("- lint failed (30: REQ-00000, REQ-00001, REQ-00002, …)");
    expect(reason.match(/De Morgan/g)).toHaveLength(1);
    expect(reason).toContain("- REQ-00000: own item 0; a; b; c; and 1 more");
    expect(reason).toContain("- and 18 more requirements");
    expect(reason.split("\n").length).toBeLessThan(25);
  });
  it("ends with the one verify, with no code, that proves everything that changed", () => {
    const gates = { "REQ-A": { pass: false, status: "building", agentCanFix: ["unit not run"], askDev: [] }, "REQ-B": { pass: false, status: "building", agentCanFix: ["lint not run"], askDev: [] } };
    const verdict = stopDecision(gates, 0, 3, null);
    expect(verdict.stop ? "" : verdict.reason).toContain("in one run, when the piece of work is done: `lastro verify` with no code (or lastro_verify without codes)");
    expect(verdict.stop ? "" : verdict.reason).toContain("the MCP tool lastro_pause");
  });
  it("lets the agent stop when only a question for the dev holds things, when paused, or after the block limit", () => {
    expect(stopDecision({ "REQ-A": { pass: false, status: "building", agentCanFix: [], askDev: ["open_question Q-AAAAA"] } }, 0, 3, null)).toEqual({ stop: true });
    expect(stopDecision(red, 0, 3, "waiting for the client")).toMatchObject({ stop: true });
    expect(stopDecision(red, 3, 3, null)).toMatchObject({ stop: true });
  });
});

describe("what holds the agent's stop", () => {
  it("is only the requirement it is working on, not every red gate in the project", () => {
    const red = { pass: false, status: "building", agentCanFix: ["unit failed"], askDev: [] };
    const all = { "REQ-A": red, "REQ-B": red };
    expect(gatesForStop(all, "REQ-A")).toEqual({ "REQ-A": red });
    expect(gatesForStop(all, null)).toEqual({});
    expect(gatesForStop(all, "REQ-Z")).toEqual({});
  });
});

describe("session context", () => {
  it("starts with how to work with Lastro, for a session that starts from zero: the application first", () => {
    expect(TOOLBOX).toContain("The work is the application the dev asked for");
    expect(TOOLBOX).toContain("prove it with one `lastro verify` and no code");
    expect(TOOLBOX).toContain("While coding, run its tests directly");
    expect(TOOLBOX).toContain("one test per criterion, at the level its checks says");
    expect(TOOLBOX).toContain("A red gate does not stop you while you build");
    expect(TOOLBOX).toContain("Work goes in deliveries (`lastro dlv`)");
    expect(TOOLBOX).toContain("After approval it is a revision with its reason; nothing to unlock or approve again");
  });

  it("puts the active requirements, locks and invariants in front of the agent", () => {
    const ctx: AgentContext = {
      project: "billing", rules: ["Work only on approved requirements."],
      active: [{ code: "REQ-A", title: "Discount", status: "building", type: "calculation", statement: "8% above 50 seats", where: null, criteria: [{ code: "AC-1", text: "60 seats → 8%", tests: ["t.ts::60"], locked: true }], blockers: [] }],
      pending: [], glossary: [{ term: "seat", means: "an active user", note: null }], invariants: [{ code: "INV-1", text: "Totals never negative" }], design: null, decisions: [], openQuestions: [],
    };
    const text = contextText(ctx);
    expect(text).toContain("### REQ-A (building, calculation): Discount");
    expect(text).toContain("AC-1 [delivered, locked]");
    expect(text).toContain("INV-1: Totals never negative");
  });

  it("shows each criterion as its script and each delivery where it is (REQ-D3PV1)", () => {
    const ctx: AgentContext = {
      project: "billing", rules: [], pending: [], glossary: [], invariants: [], design: null, decisions: [], openQuestions: [],
      active: [{ code: "REQ-A", title: "Discount", status: "building", type: "calculation", statement: "8% above 50 seats", where: null, criteria: [{ code: "AC-1", text: "x", does: "open the invoice", shows: "the 8% line", checks: "screen", tests: [], locked: false }], blockers: [] }],
      deliveries: [
        { code: "DLV-AAAAA", title: "Discount", stage: "build", loop: 2, wave: 1, building: ["REQ-A"], ready: false, missing: ["build.verified REQ-A"] },
        { code: "DLV-BBBBB", title: "Export", stage: "scope", loop: 1, wave: null, building: [], ready: true, missing: [] },
      ],
    };
    const text = contextText(ctx);
    expect(text).toContain("- AC-1 (screen): do: open the invoice → shows: the 8% line (no test yet)");
    expect(text).toContain("- DLV-AAAAA (build, loop 2): Discount; wave 1: REQ-A. missing: build.verified REQ-A");
    expect(text).toContain("- DLV-BBBBB (scope, loop 1): Export. scope is done: lastro dlv next DLV-BBBBB");
  });

  it("tells the agent the test rules and which requirements wait for its tests", () => {
    const ctx: AgentContext = {
      project: "billing", rules: [], active: [], pending: [], glossary: [], invariants: [], design: null, decisions: [], openQuestions: [],
      tests: { redFirst: true, examplesInTests: true, coverageReport: "coverage/lcov.info", types: { ui: { levels: ["unit", "e2e"], coverage: { functions: 90 } }, content: { levels: [], coverage: null } } },
      needTests: [{ code: "REQ-B", title: "Invoice line", type: "ui", missing: ["missing_test_level e2e"] }],
    };
    const text = contextText(ctx);
    expect(text).toContain("- Red first: a test seen failing before its code proves more (suggested: it holds nothing).");
    expect(text).toContain("- ui: tests at unit, e2e; coverage of the touched files: functions ≥ 90% (suggested: it holds nothing)");
    expect(contextText({ ...ctx, tests: { ...ctx.tests, strict: true } as never })).toContain("- Red first: a test seen failing before its code proves more.");
    expect(text).not.toContain("- content:");
    expect(text).toContain("## Waiting for your tests\n- REQ-B (ui): Invoice line: missing_test_level e2e");
  });
});

describe("the Stop hook does not repeat itself", () => {
  const dir = () => {
    const root = mkdtempSync(join(tmpdir(), "lastro-state-"));
    return new HookState(root);
  };

  it("keeps a pause for its 30 minutes instead of one turn", () => {
    const state = dir();
    state.pause("waiting for the full verify");
    expect(state.takePause()).toBe("waiting for the full verify");
    expect(state.takePause()).toBe("waiting for the full verify");
  });

  it("knows a verify is running while its process lives, and forgets it when it ended", () => {
    const state = dir();
    expect(state.verifyRunning()).toBe(false);
    state.markVerifyRunning(true);
    expect(state.verifyRunning()).toBe(true);
    state.markVerifyRunning(false);
    expect(state.verifyRunning()).toBe(false);
  });

  it("keeps the gate it let go after the block limit, and the key changes only when what holds the requirements changes", () => {
    const state = dir();
    const red = { "REQ-A": { pass: false, status: "building", agentCanFix: ["unit not run", "lint not run"], askDev: [] } };
    const key = gateKey(red);
    expect(gateKey({ "REQ-A": { ...red["REQ-A"], agentCanFix: ["lint not run", "unit not run"] } })).toBe(key);
    expect(gateKey({ "REQ-A": { ...red["REQ-A"], agentCanFix: ["unit failed"] } })).not.toBe(key);
    const b = { pass: false, status: "building", agentCanFix: ["lint failed"], askDev: [] };
    expect(gateKey({ "REQ-B": b, ...red })).toBe(gateKey({ ...red, "REQ-B": b }));
    state.setSettled("s1", key);
    expect(state.settled("s1")).toBe(key);
    expect(state.settled("s2")).toBeNull();
  });
});
