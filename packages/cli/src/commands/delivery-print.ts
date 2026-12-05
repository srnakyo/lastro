/** A delivery as the server answers it, in the parts the CLI prints. */
export interface DeliveryShown {
  code: string;
  title: string;
  goal: string | null;
  stage: string;
  loop: number;
  ready: boolean;
  rejected: boolean;
  stages: { stage: string; position: string; loops: boolean; progress: { done: number; total: number } }[];
  now: { stage: string; wave: number | null; items: string[] };
  missing: { key: string; detail?: string; failed?: boolean }[];
  answers: { question: string; answer: string }[];
  items: { code: string; title: string; status: string; wave: number }[];
  waves: { wave: number; items: string[]; built: number; total: number }[];
  progress?: { percent: number; step: number; steps: number };
  critiques?: { stage: string; critic: string; verdict: string; note: string | null; returned: boolean }[];
  merge?: { pullRequest: { url: string; head: string; mergeable: string; ci: string } | null; reviewed: string | null; ok: { commit: string } | null; ready: boolean; commands: { merge: string | null; record: string } };
  production?: { url: string | null; account: string | null; running: boolean; progress: { done: number; total: number }; etaMs: number | null };
  script?: { requirement: string; criterion: string; text: string; does: string | null; shows: string | null; checks: string | null; local: { passed: boolean; note: string | null } | null; production: { passed: boolean; note: string | null } | null }[];
}

const MARK: Record<string, string> = { done: "✓", current: "▶", upcoming: "○" };
const percent = (p: { done: number; total: number }) => (p.total ? `${Math.round((p.done / p.total) * 100)}%` : "");
const condition = (c: { key: string; detail?: string; failed?: boolean }) => `${c.failed ? "✗ " : ""}${c.key}${c.detail ? ` ${c.detail}` : ""}`;

const short = (sha: string | null | undefined) => (sha ? sha.slice(0, 7) : "none");

/** The critics of the current stage, one line. */
function criticsLine(d: DeliveryShown) {
  const mine = (d.critiques ?? []).filter((c) => c.stage === d.stage);
  return mine.length ? `CRITICS: ${mine.map((c) => `${c.critic} ${c.verdict}${c.returned ? " (came back)" : ""}`).join(", ")}` : "";
}

/** At the merge: the pull request, the commit reviewed, the OK, and the command when it can merge. */
function mergeLines(d: DeliveryShown) {
  const m = d.merge;
  if (d.stage !== "merge" || !m?.pullRequest) return [];
  const pr = m.pullRequest;
  return [
    `PR: ${pr.url}  head ${short(pr.head)}  reviewed ${short(m.reviewed)}  ${pr.mergeable}  CI ${pr.ci}  OK ${m.ok ? short(m.ok.commit) : "not given"}`,
    m.ready && m.commands.merge ? `CAN MERGE: ${m.commands.merge}
  then: ${m.commands.record}` : "",
  ];
}

/** In production: where, as whom, and how far the automated steps are. */
function productionLine(d: DeliveryShown) {
  const p = d.production;
  if (d.stage !== "production" || !p) return "";
  const eta = p.etaMs !== null && p.running ? `, about ${Math.ceil(p.etaMs / 1000)}s left` : "";
  return `PRODUCTION: ${p.url ?? "no address"}${p.account ? ` as ${p.account}` : ""}  ${p.progress.done} of ${p.progress.total} automated${p.running ? ` running${eta}` : ""}`;
}

/** One line per open delivery: where it is and how far the stage went. */
export function deliveryRow(d: DeliveryShown): string {
  const stage = d.stages.find((s) => s.position === "current");
  return `${d.code}  ${d.stage}${stage ? ` ${percent(stage.progress)}` : ""}  loop ${d.loop}  ${d.title}`;
}

/** The delivery as a panel in the terminal: the stage line, NOW, MISSING, the waves. */
export function deliveryPanel(d: DeliveryShown): string {
  const line = d.stages.map((s) => `${MARK[s.position] ?? "○"} ${s.stage}${s.position === "current" ? ` ${percent(s.progress)}` : ""}`).join("  ");
  const now = d.now.stage === "build" && d.now.wave ? `build, wave ${d.now.wave}: ${d.now.items.join(", ")}` : d.stage;
  const missing = d.ready ? [`  the stage is done: lastro dlv next ${d.code}`] : d.missing.slice(0, 20).map((c) => `  - ${condition(c)}`);
  return [
    `${d.code}  ${d.title}  (loop ${d.loop}${d.progress ? `, ${d.progress.percent}%, stage ${d.progress.step} of ${d.progress.steps}` : ""})`,
    d.goal ? `  ${d.goal}` : "",
    line,
    `NOW: ${now}`,
    criticsLine(d),
    ...mergeLines(d),
    productionLine(d),
    d.rejected ? `REJECTED: moving on opens loop ${d.loop + 1} (lastro dlv next ${d.code})` : "",
    `MISSING:${d.ready ? "" : ` ${d.missing.length}`}`,
    ...missing,
    d.waves.length ? `WAVES:\n${d.waves.map((w) => `  ${w.wave}: ${w.items.join(", ")} (${w.built} of ${w.total} built)`).join("\n")}` : "",
  ].filter(Boolean).join("\n");
}

/** The test script: each criterion as a step, what to do and what must show, and how it was checked. */
export function deliveryScript(d: DeliveryShown): string {
  const steps = d.script ?? [];
  if (steps.length === 0) return "no step yet: the delivery has no criteria";
  const result = (c: { passed: boolean; note: string | null } | null) => (c ? (c.passed ? "✓" : `✗ ${c.note ?? ""}`.trim()) : "○");
  return steps
    .map((s, i) => [
      `${i + 1}. ${s.requirement} ${s.criterion}${s.checks ? ` (${s.checks})` : ""}  local ${result(s.local)}  production ${result(s.production)}`,
      s.does ? `   do: ${s.does}` : `   ${s.text}`,
      s.shows ? `   must show: ${s.shows}` : "",
    ].filter(Boolean).join("\n"))
    .join("\n");
}
