import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ProjectConfig } from "@lastro/shared";
import { boundFiles, fileHashes, treeHash, type RequirementToVerify } from "@lastro/runner";

/** A requirement as the verify plan sends it: with the fingerprints of its last run and of its evidence. */
export type PlannedRequirement = RequirementToVerify & { status: string; lastTree?: string | null; evidenceTree?: string | null };

interface Attempt {
  /** Its files' content, its tests and its flow when it last ran here. */
  fingerprint: string;
  /** The content of each file it is bound to, to tell which ones changed. */
  files: Record<string, string>;
  passed: boolean;
}

/** Requirements in these states are checked by a verify of what changed. */
const ACTIVE = new Set(["building", "reopened", "verified"]);

/**
 * What each requirement last ran on, on this machine, and whether it passed. A verify of what changed runs the
 * requirements whose code, test files, tests or flow differ from then; a verified requirement nothing changed
 * under is not run again. Without memory of a requirement (a fresh machine), the server's fingerprints stand in.
 */
export class VerifyMemory {
  private readonly path: string;
  private cache: Map<string, Attempt> | null = null;

  constructor(private readonly root: string) {
    this.path = join(root, ".lastro", ".out", "verify-memory.json");
  }

  private attempts(): Map<string, Attempt> {
    this.cache ??= new Map(Object.entries(existsSync(this.path) ? (JSON.parse(readFileSync(this.path, "utf8")) as Record<string, Attempt>) : {}));
    return this.cache;
  }

  private files(r: RequirementToVerify) {
    return fileHashes(this.root, [...boundFiles(r), ...(r.testFiles ?? [])]);
  }

  fingerprint(r: RequirementToVerify, config: ProjectConfig): string {
    const flow = { global: config.global_flow, type: config.types[r.type] ?? null, commands: config.commands };
    return createHash("sha256").update(JSON.stringify([this.files(r), [...(r.tests ?? [])].sort(), flow])).digest("hex");
  }

  /** Whether anything it is bound to changed since it last ran here (or, without memory, since its last run or evidence on the server). */
  changed(r: PlannedRequirement, config: ProjectConfig): boolean {
    const last = this.attempts().get(r.code);
    if (last) return last.fingerprint !== this.fingerprint(r, config);
    const tree = treeHash(this.root, boundFiles(r));
    return (r.status === "verified" ? (r.evidenceTree ?? null) : (r.lastTree ?? null)) !== tree;
  }

  /** Verified, and nothing it is bound to changed since it last passed. */
  unchanged(r: PlannedRequirement, config: ProjectConfig): boolean {
    const last = this.attempts().get(r.code);
    return r.status === "verified" && (last ? last.passed : true) && !this.changed(r, config);
  }

  /** The block a verify of what changed runs: the active requirements anything changed under. */
  block<T extends PlannedRequirement>(requirements: T[], config: ProjectConfig): T[] {
    return requirements.filter((r) => ACTIVE.has(r.status) && this.changed(r, config));
  }

  /** The changed files that pull the most requirements into a block: a shared file explains a big one. */
  sharedChanges(block: RequirementToVerify[], top = 3): { file: string; requirements: number }[] {
    const count = new Map<string, number>();
    for (const r of block) {
      const before = this.attempts().get(r.code)?.files;
      if (!before) continue;
      const now = this.files(r);
      for (const file of new Set([...Object.keys(before), ...Object.keys(now)])) if (before[file] !== now[file]) count.set(file, (count.get(file) ?? 0) + 1);
    }
    return [...count].map(([file, requirements]) => ({ file, requirements })).sort((a, b) => b.requirements - a.requirements || a.file.localeCompare(b.file)).slice(0, top);
  }

  /** Keeps what these requirements ran on and whether they passed. */
  remember(ran: { requirement: RequirementToVerify; passed: boolean }[], config: ProjectConfig) {
    const attempts = this.attempts();
    for (const { requirement, passed } of ran) attempts.set(requirement.code, { fingerprint: this.fingerprint(requirement, config), files: this.files(requirement), passed });
    mkdirSync(dirname(this.path), { recursive: true });
    writeFileSync(this.path, JSON.stringify(Object.fromEntries(attempts), null, 2));
  }
}
