import { agentContext, deliveriesService, glossaryService, LastroError, requirementsService } from "@lastro/core";

const JSON_TYPE = "application/json";

interface Fixed {
  uri: string;
  name: string;
  title: string;
  description: string;
  read: (projectId: string) => Promise<unknown>;
}

/** What an agent can read without calling a tool, and attach to a prompt (@lastro:lastro://context in Claude Code). */
const FIXED: Fixed[] = [
  { uri: "lastro://context", name: "context", title: "Project context", description: "Active requirements, glossary, invariants, layout contract, recent decisions and open questions: what lastro_context answers.", read: agentContext },
  { uri: "lastro://requirements", name: "requirements", title: "Requirements", description: "Every requirement with its status, type and what holds it back.", read: async (p) => (await requirementsService.list(p, {})).map((v) => ({ code: v.code, title: v.title, status: v.status, type: v.type, blockers: v.blockers.map((b) => b.kind) })) },
  { uri: "lastro://deliveries", name: "deliveries", title: "Deliveries", description: "The deliveries, open ones first: stage, loop and the wave being built.", read: (p) => deliveriesService.list(p, {}) },
  { uri: "lastro://glossary", name: "glossary", title: "Glossary", description: "The project's domain terms and invariants.", read: (p) => glossaryService.get(p) },
];

/** One requirement or one delivery, by its code. */
const TEMPLATES = [
  { uriTemplate: "lastro://requirements/{code}", name: "requirement", title: "A requirement", description: "One requirement: quotes, fields, criteria with their tests, decisions, questions and what holds it back.", mimeType: JSON_TYPE },
  { uriTemplate: "lastro://deliveries/{code}", name: "delivery", title: "A delivery", description: "One delivery: its stages, the waves, the test script, critics, the merge and production.", mimeType: JSON_TYPE },
];

const ONE = /^lastro:\/\/(requirements|deliveries)\/([A-Za-z0-9-]+)$/;

/** The resources every project has, as listed. */
export const fixedResources = () => FIXED.map(({ read: _read, ...r }) => ({ ...r, mimeType: JSON_TYPE }));

/** The resources to show: the fixed ones, every requirement and the open deliveries. */
export async function listResources(projectId: string) {
  const [requirements, deliveries] = await Promise.all([requirementsService.list(projectId, {}), deliveriesService.list(projectId, { open: true })]);
  return {
    resources: [
      ...fixedResources(),
      ...requirements.map((v) => ({ uri: `lastro://requirements/${v.code}`, name: v.code, title: `${v.code}: ${v.title}`, mimeType: JSON_TYPE })),
      ...deliveries.map((d) => ({ uri: `lastro://deliveries/${d.code}`, name: d.code, title: `${d.code}: ${d.title}`, mimeType: JSON_TYPE })),
    ],
  };
}

export const listTemplates = () => ({ resourceTemplates: TEMPLATES });

/** A resource the server does not have: MCP's "resource not found" error. */
export class ResourceNotFound extends Error {
  readonly code = -32002;

  constructor(uri: string) {
    super(`no resource ${uri}`);
  }
}

async function content(projectId: string, uri: string): Promise<unknown> {
  const fixed = FIXED.find((r) => r.uri === uri);
  if (fixed) return fixed.read(projectId);
  const [, kind, code] = ONE.exec(uri) ?? [];
  if (!kind || !code) throw new ResourceNotFound(uri);
  try {
    return kind === "requirements" ? await requirementsService.get(projectId, code.toUpperCase()) : await deliveriesService.get(projectId, code.toUpperCase());
  } catch (error) {
    if (error instanceof LastroError && error.code === "NOT_FOUND") throw new ResourceNotFound(uri);
    throw error;
  }
}

export async function readResource(projectId: string, uri: string) {
  return { contents: [{ uri, mimeType: JSON_TYPE, text: JSON.stringify(await content(projectId, uri), null, 2) }] };
}
