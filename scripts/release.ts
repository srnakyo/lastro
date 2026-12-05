/**
 * Prepares a release: bun scripts/release.ts <version>
 * Writes the version in every file that carries it and dates the CHANGELOG's unreleased notes. Then commit, tag
 * v<version> and push the tag: the release workflow publishes the CLI, the server images and the GitHub release.
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { LASTRO_VERSION } from "@lastro/shared";
import { prepareRelease } from "./release/prepare";

const root = fileURLToPath(new URL("..", import.meta.url));
const version = prepareRelease(root, process.argv[2], LASTRO_VERSION);
// The OpenAPI document says the version: written again by a new process, which reads the new one.
execFileSync("bun", ["scripts/openapi.ts"], { cwd: root, stdio: "ignore" });
console.log(`Lastro ${version}: versions and CHANGELOG written. Next:\n  git commit -am "Release ${version}" && git tag v${version} && git push origin main v${version}`);
