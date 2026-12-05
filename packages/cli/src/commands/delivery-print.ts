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
  script?: { requirement: string; criterion: string; text: string; does: string | null; shows: string | null; checks: string | null; local: { passed: boolean; note: string | null } | null; production: { passed: boolean; note: string | null } | null }[];
}

const MARK: Record<string, string> = { done: "✓", current: "▶", upcoming: "○" };
const percent = (p: { done: number; total: number }) => (p.total ? `${Math.round((p.done / p.total) * 100)}%` : "");
const condition = (c: { key: string; detail?: string; failed?: boolean }) => `${c.failed ? "✗ " : ""}${c.key}${c.detail ? ` ${c.detail}` : ""}`;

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
    `${d.code}  ${d.title}  (loop ${d.loop})`,
    d.goal ? `  ${d.goal}` : "",
    line,
    `NOW: ${now}`,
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
