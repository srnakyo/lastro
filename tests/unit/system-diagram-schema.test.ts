import { describe, expect, it } from "bun:test";
import { systemDiagramInputSchema } from "@lastro/shared";

describe("a diagram of the system (REQ-D1AGR)", () => {
  it("takes a slug of lowercase letters, digits and hyphens, a title and a Mermaid source, and refuses the rest", () => {
    expect(systemDiagramInputSchema.parse({ slug: "send-flow", title: " Sending ", source: "sequenceDiagram\n  A->>B: hi\n" })).toEqual({ slug: "send-flow", title: "Sending", source: "sequenceDiagram\n  A->>B: hi" });
    for (const slug of ["Send", "send flow", "-send", "a".repeat(64)]) expect(systemDiagramInputSchema.safeParse({ slug, title: "x", source: "x" }).success).toBe(false);
    expect(systemDiagramInputSchema.safeParse({ slug: "x", title: "x", source: " " }).success).toBe(false);
  });
});
