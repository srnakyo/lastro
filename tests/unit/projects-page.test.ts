import { describe, expect, it } from "bun:test";
import { pageProjects, type ProjectSummary } from "@lastro/core";
import { projectsPageSchema } from "@lastro/shared";
import { projectsSearchSchema, toAddress, viewOf, withDefaults } from "../../apps/web/src/components/projects/projects-search";

let next = 0;
function project(over: Partial<ProjectSummary> & { key: string }): ProjectSummary {
  next += 1;
  return {
    id: `id-${next}`, name: over.key, description: null, language: "en", requirements: 1, pending: 0, coverage: 100,
    tests: { tests: 0, passed: 0, failed: 0, skipped: 0, pending: 0 }, lastRun: null, gate: "no_runs", ...over,
  };
}

const page = (all: ProjectSummary[], raw: Parameters<typeof projectsPageSchema.parse>[0] = {}) => pageProjects(all, projectsPageSchema.parse(raw));
const keys = (r: { items: ProjectSummary[] }) => r.items.map((p) => p.key);

describe("one page of projects (REQ-PR0J5 AC-2)", () => {
  const at = (minutes: number) => ({ startedAt: new Date(Date.UTC(2026, 11, 1, 12, minutes)), status: "passed" });
  const all = [
    project({ key: "b", name: "beta", requirements: 4, pending: 3, coverage: 50, lastRun: at(5), gate: "failing" }),
    project({ key: "a", name: "Álpha", description: "Fleet routes", requirements: 2, pending: 1, coverage: 100, lastRun: at(9), gate: "passing" }),
    project({ key: "z", name: "zeta", requirements: 0, pending: 0, coverage: 0 }),
    project({ key: "c", name: "gamma", requirements: 3, pending: 3, coverage: 20 }),
  ];

  it("sorts by name ignoring case and accents, by the latest run with the unverified last, by the most pending and by the least covered", () => {
    expect(keys(page(all))).toEqual(["a", "b", "c", "z"]);
    expect(keys(page(all, { sort: "activity" }))).toEqual(["a", "b", "c", "z"]);
    expect(keys(page(all, { sort: "pending" }))).toEqual(["b", "c", "a", "z"]);
    // A project with nothing to cover is not the least covered: it goes last.
    expect(keys(page(all, { sort: "coverage" }))).toEqual(["c", "b", "a", "z"]);
  });

  it("finds by name, key or description, case and accents ignored, and counts the gates over what it found", () => {
    expect(keys(page(all, { q: "alpha" }))).toEqual(["a"]);
    expect(keys(page(all, { q: "FLEET" }))).toEqual(["a"]);
    expect(keys(page(all, { q: "  z " }))).toEqual(["z"]);
    expect(page(all, { q: "a" }).counts).toEqual({ all: 4, failing: 1, passing: 1, no_runs: 2 });
    expect(page(all, { q: "nothing like it" })).toMatchObject({ counts: { all: 0 }, total: 0, page: 1, pages: 1, items: [] });
  });

  it("filters by gate and cuts the page asked, keeping it within the pages", () => {
    expect(keys(page(all, { filter: "no_runs" }))).toEqual(["c", "z"]);
    expect(page(all, { size: 3, page: 2 })).toMatchObject({ total: 4, pages: 2, page: 2 });
    expect(keys(page(all, { size: 3, page: 2 }))).toEqual(["z"]);
    expect(page(all, { size: 3, page: 50 }).page).toBe(2);
  });
});

describe("the projects page's address", () => {
  it("keeps only what differs from the defaults of the view, so a plain visit stays the bare page", () => {
    expect(toAddress(withDefaults({}, "cards"), "cards")).toEqual({});
    expect(toAddress(withDefaults({}, "table"), "table")).toEqual({});
    expect(withDefaults({}, "table").size).toBe(25);
    const search = { q: "fleet", filter: "failing", sort: "pending", page: 2, size: 24 } as const;
    expect(toAddress(search, "cards")).toEqual(search);
    // The cards' default size is not the table's.
    expect(toAddress({ ...search, size: 12 }, "table")).toMatchObject({ size: 12 });
  });

  it("drops what it does not know instead of failing the page, and takes the table until the person picks the cards", () => {
    expect(projectsSearchSchema.parse({ filter: "broken", sort: "name", page: 0, size: 500, q: "x" })).toEqual({ sort: "name", q: "x" });
    expect(viewOf("cards")).toBe("cards");
    expect(viewOf(null)).toBe("table");
    expect(viewOf("grid")).toBe("table");
  });
});
