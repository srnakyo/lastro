import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { ProjectConfig } from "@lastro/shared";
import { boundFiles, fileHashes, treeHash, type RequirementToVerify } from "@lastro/runner";

/**
 * What each requirement last passed on, on this machine: its code (the files its evidence is bound to), its test
 * files, its tests and the flow of its type. A verified requirement on the same fingerprint is not run again:
 * nothing it is bound to changed, so the run would only repeat its last pass.
 */
export class VerifyReuse {
  private readonly path: string;

  constructor(private readonly root: string) {
    this.path = join(root, ".lastro", ".out", "verified-on.json");
  }

  private read(): Record<string, string> {
    return existsSync(this.path) ? (JSON.parse(readFileSync(this.path, "utf8")) as Record<string, string>) : {};
  }

  fingerprint(r: RequirementToVerify, config: ProjectConfig): string {
    const flow = { global: config.global_flow, type: config.types[r.type] ?? null, commands: config.commands };
    const parts = [treeHash(this.root, boundFiles(r)), JSON.stringify(fileHashes(this.root, r.testFiles ?? [])), JSON.stringify([...(r.tests ?? [])].sort()), JSON.stringify(flow)];
    return createHash("sha256").update(parts.join("\n")).digest("hex");
  }

  /** Verified, and nothing it is bound to changed since it last passed here. */
  unchanged(r: RequirementToVerify & { status: string }, config: ProjectConfig): boolean {
    return r.status === "verified" && this.read()[r.code] === this.fingerprint(r, config);
  }

  /** Keeps what these requirements passed on; a requirement that failed loses what it had. */
  remember(passed: RequirementToVerify[], failed: string[], config: ProjectConfig) {
    const known = new Map(Object.entries(this.read()));
    for (const r of passed) known.set(r.code, this.fingerprint(r, config));
    for (const code of failed) known.delete(code);
    mkdirSync(dirname(this.path), { recursive: true });
    writeFileSync(this.path, JSON.stringify(Object.fromEntries(known), null, 2));
  }
}
