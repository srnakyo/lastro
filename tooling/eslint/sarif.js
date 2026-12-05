import { relative } from "node:path";
import process from "node:process";
import { pathToFileURL } from "node:url";

/** ESLint's severity in SARIF: 2 is an error, 1 a warning. */
const level = (severity) => (severity === 2 ? "error" : "warning");

/** One message of one file as a SARIF result; a message ESLint was told to silence carries its suppression. */
function result(file, message, suppressed) {
  return {
    ruleId: message.ruleId ?? "eslint",
    level: level(message.severity),
    message: { text: message.message },
    locations: [{ physicalLocation: { artifactLocation: { uri: file }, region: { startLine: message.line ?? 1, startColumn: message.column ?? 1 } } }],
    ...(suppressed ? { suppressions: [{ kind: "inSource", status: "accepted" }] } : {}),
  };
}

/**
 * ESLint results as a SARIF 2.1.0 log, the format Lastro's lint stage reads: one run, one result per message,
 * file paths relative to the folder ESLint ran in. Use it with `eslint -f ./tooling/eslint/sarif.js -o out.sarif`.
 */
export default function sarif(results, context) {
  const cwd = context?.cwd ?? process.cwd();
  const findings = results.flatMap((r) => {
    const file = relative(cwd, r.filePath).split("\\").join("/");
    return [...r.messages.map((m) => result(file, m, false)), ...(r.suppressedMessages ?? []).map((m) => result(file, m, true))];
  });
  const log = {
    version: "2.1.0",
    $schema: "https://json.schemastore.org/sarif-2.1.0.json",
    runs: [{ tool: { driver: { name: "ESLint", informationUri: "https://eslint.org" } }, originalUriBaseIds: { "%SRCROOT%": { uri: `${pathToFileURL(cwd).href}/` } }, results: findings }],
  };
  return JSON.stringify(log, null, 2);
}
