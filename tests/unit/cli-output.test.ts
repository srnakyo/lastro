import { afterEach, describe, expect, it, spyOn } from "bun:test";
import { ApiError, OfflineError } from "../../packages/cli/src/api/client";
import { NotSetUpError } from "../../packages/cli/src/config/not-set-up";
import { EXIT_CODES, exitCodeOf, exitCodesHelp, reportError } from "../../packages/cli/src/exit";
import { out, signature, table } from "../../packages/cli/src/output";
import { buildProgram } from "../../packages/cli/src/program";

/** What the CLI printed, line by line, on stdout and on stderr. */
function capture() {
  const stdout: string[] = [];
  const stderr: string[] = [];
  const log = spyOn(console, "log").mockImplementation((line: unknown) => void stdout.push(String(line)));
  const error = spyOn(console, "error").mockImplementation((line: unknown) => void stderr.push(String(line)));
  const write = spyOn(process.stderr, "write").mockImplementation((chunk: unknown) => (stderr.push(String(chunk)), true));
  return { stdout, stderr, restore: () => [log, error, write].forEach((s) => s.mockRestore()) };
}

/** Parses `lastro <args>` with a probe command that says whether --json was on. */
async function parse(args: string[]) {
  const seen: boolean[] = [];
  const program = buildProgram();
  program.command("probe").action(() => void seen.push(out.isJson));
  await program.parseAsync(args, { from: "user" });
  return seen[0];
}

const notFound = new ApiError(404, "NOT_FOUND", "REQ-ZZZZZ not found", { code: "REQ-ZZZZZ" });
const notSetUp = new NotSetUpError("no .lastro/ here: run lastro init");

afterEach(() => out.useJson(false));

describe("the CLI's output, for a person or with --json (REQ-JS0N2)", () => {
  it("prints the result and the lines along the way for a person, and with --json only one JSON value", () => {
    const io = capture();
    try {
      const say = () => {
        out.result({ approved: ["REQ-K7Q2M"] }, () => console.log("approved REQ-K7Q2M"));
        out.say("checking the gate");
        out.text(() => console.log("a table"));
        out.data({ unchanged: true });
        signature("verify");
      };
      say();
      expect(io.stdout).toEqual(["approved REQ-K7Q2M", "checking the gate", "a table", "◒ lastro verify\n"]);
      io.stdout.length = 0;
      out.useJson(true);
      say();
      expect(io.stdout.map((line) => JSON.parse(line) as unknown)).toEqual([{ approved: ["REQ-K7Q2M"] }, { unchanged: true }]);
    } finally {
      io.restore();
    }
  });

  it("lines a table up in columns", () => {
    const io = capture();
    try {
      table([["REQ-K7Q2M", "approved"], ["REQ-49C1W", "in_building"]]);
      table([]);
      expect(io.stdout).toEqual(["REQ-K7Q2M  approved", "REQ-49C1W  in_building"]);
    } finally {
      io.restore();
    }
  });

  it("turns --json on before or after the command", async () => {
    expect(await parse(["probe", "--json"])).toBe(true);
    expect(await parse(["--json", "probe"])).toBe(true);
    expect(await parse(["probe"])).toBe(false);
  });
});

describe("the CLI's exit codes (REQ-JS0N2)", () => {
  it("end with 3 when the server refuses, 4 when it does not answer, 5 when not set up, 2 when used wrong and 1 otherwise", async () => {
    expect(EXIT_CODES.map((e) => e.code)).toEqual([0, 1, 2, 3, 4, 5]);
    expect(exitCodeOf(notFound)).toBe(3);
    expect(exitCodeOf(new OfflineError("http://localhost:4317"))).toBe(4);
    expect(exitCodeOf(notSetUp)).toBe(5);
    expect(exitCodeOf(new Error("the gate is red"))).toBe(1);
    const io = capture();
    try {
      const usage = await parse(["nothing-like-this"]).catch((error: unknown) => error);
      expect(exitCodeOf(usage)).toBe(2);
      const help = await parse(["--version"]).catch((error: unknown) => error);
      expect(exitCodeOf(help)).toBe(0);
      reportError(usage);
      expect(io.stdout).toEqual([]);
    } finally {
      io.restore();
    }
  });

  it("say the error on stderr for a person, and with --json as JSON on stdout with its code", () => {
    const io = capture();
    try {
      reportError(notFound);
      reportError(notSetUp);
      expect(io.stderr).toEqual(["lastro: REQ-ZZZZZ not found (NOT_FOUND)", "lastro: no .lastro/ here: run lastro init"]);
      out.useJson(true);
      reportError(notFound);
      reportError(notSetUp);
      expect(io.stdout.map((line) => JSON.parse(line) as unknown)).toEqual([
        { error: { message: "REQ-ZZZZZ not found", code: "NOT_FOUND", exit: 3, details: { code: "REQ-ZZZZZ" } } },
        { error: { message: "no .lastro/ here: run lastro init", code: "NOT_SET_UP", exit: 5 } },
      ]);
    } finally {
      io.restore();
    }
  });

  it("are listed in the help, each with what it means", () => {
    const help = exitCodesHelp();
    for (const e of EXIT_CODES) expect(help).toContain(`  ${e.code}  ${e.meaning}`);
  });
});
