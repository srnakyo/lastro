import { describe, expect, it, spyOn } from "bun:test";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { compareVersions, LASTRO_VERSION, sameSeries } from "@lastro/shared";
import { VersionCheck, versionWarning } from "../../packages/cli/src/api/version-check";
import { releaseNotes } from "../../scripts/release/changelog";
import { versionsIn } from "../../scripts/release/files";

const root = fileURLToPath(new URL("../..", import.meta.url));

describe("one version for Lastro (REQ-VRSN1)", () => {
  it("is the same in the CLI, the server, the plugin and every file that carries it, and the CHANGELOG has its notes", () => {
    const versions = versionsIn(root);
    expect(Object.keys(versions).length).toBeGreaterThanOrEqual(3);
    for (const [path, version] of Object.entries(versions)) expect({ path, version }).toEqual({ path, version: LASTRO_VERSION });
    expect(releaseNotes(readFileSync(`${root}CHANGELOG.md`, "utf8"), LASTRO_VERSION)).toBeTruthy();
  });

  it("orders versions and tells the same series: the same major, and the same minor while the major is 0", () => {
    expect(compareVersions("0.18.0", "0.9.4")).toBeGreaterThan(0);
    expect(compareVersions("v1.2.3", "1.2.3")).toBe(0);
    expect(sameSeries("0.18.0", "0.18.3")).toBe(true);
    expect(sameSeries("0.18.0", "0.19.0")).toBe(false);
    expect(sameSeries("1.2.0", "1.9.1")).toBe(true);
    expect(sameSeries("1.2.0", "2.0.0")).toBe(false);
  });

  it("warns once, naming what to update, when the server is of another series", () => {
    expect(versionWarning("0.18.4", "0.18.0")).toBeNull();
    expect(versionWarning(null, "0.18.0")).toBeNull();
    expect(versionWarning("0.19.0", "0.18.0")).toContain("npm install -g @nakyo/lastro@0.19.0");
    expect(versionWarning("0.17.2", "0.18.0")).toContain("update the server");
    const lines: string[] = [];
    const check = new VersionCheck((line) => lines.push(line));
    const answer = (version: string) => new Response("{}", { headers: { "x-lastro-version": version } });
    check.see(answer(LASTRO_VERSION));
    check.see(answer("99.0.0"));
    check.see(answer("99.0.0"));
    expect(lines).toHaveLength(1);
    const stderr: string[] = [];
    const write = spyOn(process.stderr, "write").mockImplementation((chunk: unknown) => (stderr.push(String(chunk)), true));
    try {
      new VersionCheck().see(answer("99.0.0"));
    } finally {
      write.mockRestore();
    }
    expect(stderr).toEqual([`${versionWarning("99.0.0") ?? ""}\n`]);
  });
});
