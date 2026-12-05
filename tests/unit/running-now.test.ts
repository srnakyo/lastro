import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "bun:test";
import { projectState, sessionState } from "@lastro/core";
import { machineReport } from "../../packages/cli/src/hooks/machine";
import { HookState } from "../../packages/cli/src/hooks/state";

const at = new Date("2026-12-05T10:00:00Z");
const ago = (minutes: number) => new Date(at.getTime() - minutes * 60_000);

describe("what runs now, its pure rules (REQ-RNW0K)", () => {
  it("counts a session at work for 15 minutes after its last sign, waiting for 10 after its turn, gone once it ends", () => {
    expect(sessionState("file.edit", ago(14), at)).toBe("running");
    expect(sessionState("session.alive", ago(16), at)).toBeNull();
    expect(sessionState("session.stop", ago(9), at)).toBe("waiting");
    expect(sessionState("session.stop", ago(11), at)).toBeNull();
    expect(sessionState("session.end", ago(0), at)).toBeNull();
    expect(sessionState(null, null, at)).toBeNull();
  });

  it("says a project runs when any of its agents runs, else waits when any waits", () => {
    expect(projectState(["waiting", "running"])).toBe("running");
    expect(projectState(["waiting", null])).toBe("waiting");
    expect(projectState([null])).toBeNull();
  });

  it("reports the machine with its slots from LASTRO_AGENT_SLOTS (4 when unset or wrong) and a name of its own", () => {
    const report = machineReport({ LASTRO_AGENT_SLOTS: "6", LASTRO_MACHINE_NAME: "ci-runner-2" });
    expect(report).toMatchObject({ name: "ci-runner-2", slots: 6 });
    expect(report.cpus).toBeGreaterThan(0);
    expect(report.memoryMb).toBeGreaterThan(0);
    expect(report.freeMb).toBeLessThanOrEqual(report.memoryMb);
    expect(machineReport({ LASTRO_AGENT_SLOTS: "zero" }).slots).toBe(4);
    expect(machineReport({}).name.length).toBeGreaterThan(0);
  });

  it("sends the sign of life a minute at most, per session", () => {
    const state = new HookState(mkdtempSync(join(tmpdir(), "lastro-alive-")));
    expect(state.heartbeatDue("s1", 1_000_000)).toBe(true);
    expect(state.heartbeatDue("s1", 1_030_000)).toBe(false);
    expect(state.heartbeatDue("s2", 1_030_000)).toBe(true);
    expect(state.heartbeatDue("s1", 1_060_000)).toBe(true);
  });
});
