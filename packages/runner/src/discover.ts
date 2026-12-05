import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { testLevel } from "@lastro/shared";

/** A test name that links itself: "(REQ-XXXXX AC-n)" anywhere in it. */
const NAMED = /\b(REQ-[0-9A-HJKMNP-TV-Z]{5})\s+AC-\d+\b/g;
/** Bigger files are not test files worth reading. */
const MAX_BYTES = 2_000_000;

/** The files git knows here (tracked, and new ones it does not ignore). */
function repositoryFiles(root: string): string[] {
  try {
    return execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024, stdio: ["ignore", "pipe", "ignore"] })
      .split("\n")
      .filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * The test files that name a requirement's criteria in their tests ("… (REQ-XXXXX AC-1)"), by requirement: a
 * test written that way runs in the next verify even before it is linked, and that run links it by its name.
 */
export function discoverTests(root: string, levels: Record<string, string[]>, codes: string[]): Map<string, string[]> {
  const wanted = new Set(codes);
  const found = new Map<string, string[]>();
  if (wanted.size === 0) return found;
  for (const file of repositoryFiles(root)) {
    if (testLevel(file, levels) === null) continue;
    let text: string;
    try {
      if (statSync(join(root, file)).size > MAX_BYTES) continue;
      text = readFileSync(join(root, file), "utf8");
    } catch {
      continue;
    }
    for (const code of new Set([...text.matchAll(NAMED)].map((m) => m[1] as string))) {
      if (wanted.has(code)) found.set(code, [...(found.get(code) ?? []), file]);
    }
  }
  return found;
}

/** The pattern a {names} selection adds for a requirement whose tests are named after it but not linked yet. */
export const namedPattern = (code: string) => `\\(${code} AC-[0-9]+\\)`;
