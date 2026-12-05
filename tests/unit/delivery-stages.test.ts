import { describe, expect, it } from "bun:test";
import { nextStage, opensLoop } from "../../packages/core/src/deliveries/stages";

describe("the order of the stages and the loops (REQ-D3PV1)", () => {
  it("goes stage by stage and stays done at the end", () => {
    expect(nextStage("scope")).toBe("requirements");
    expect(nextStage("local_test")).toBe("review");
    expect(nextStage("production")).toBe("done");
    expect(nextStage("done")).toBe("done");
  });

  it("opens the next loop when going back from the build on, not while the spec is written", () => {
    expect(opensLoop("local_test", "plan")).toBe(true);
    expect(opensLoop("production", "build")).toBe(true);
    expect(opensLoop("plan", "requirements")).toBe(false);
    expect(opensLoop("requirements", "scope")).toBe(false);
  });
});
