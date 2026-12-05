import { toolList } from "../../apps/web/src/api-lib/mcp/catalog";
import { listPrompts } from "../../apps/web/src/api-lib/mcp/prompts";
import { LEGACY_VERSIONS, MODERN_VERSIONS } from "../../apps/web/src/api-lib/mcp/protocol";
import { fixedResources, listTemplates } from "../../apps/web/src/api-lib/mcp/resources";
import { code, GENERATED, type Language } from "./language";

const TEXT = {
  en: {
    title: "MCP reference",
    intro: "What Lastro's MCP server offers an agent. It runs over stdio (`lastro mcp`, with the CLI's login) or over HTTP at `/api/mcp?project=<key>` with an agent token (`Authorization: Bearer lst_...`). `lastro setup <agent>` writes it into each agent's configuration. The descriptions are the ones the agent reads.",
    protocol: "Protocol",
    versions: (modern: string, legacy: string) => `It speaks MCP ${modern} (each request names its version in \`_meta\`, and \`server/discover\` says what the server offers) and, for older clients, ${legacy} through \`initialize\`.`,
    tools: "Tools",
    hints: { read: "reads only", write: "changes the project", destructive: "removes or replaces", idempotent: "same result if repeated" },
    input: "Input",
    output: "Its `structuredContent` follows an `outputSchema`.",
    none: "No input.",
    resources: "Resources",
    resourcesIntro: "What an agent can read without calling a tool, and attach to a prompt. Besides these, every requirement (`lastro://requirements/<code>`) and every open delivery (`lastro://deliveries/<code>`) is listed.",
    templates: "Templates",
    prompts: "Prompts",
    promptsIntro: "Lastro's workflows, the same ones the Claude Code plugin has as skills and `lastro setup` writes for each agent.",
    argument: "Argument",
    required: "required",
  },
  "pt-BR": {
    title: "Referência do MCP",
    intro: "O que o servidor MCP do Lastro oferece a um agente. Ele roda por stdio (`lastro mcp`, com o login da CLI) ou por HTTP em `/api/mcp?project=<key>` com um token de agente (`Authorization: Bearer lst_...`). O `lastro setup <agente>` escreve isso na configuração de cada agente. As descrições são as que o agente lê, em inglês.",
    protocol: "Protocolo",
    versions: (modern: string, legacy: string) => `Fala MCP ${modern} (cada pedido diz a versão em \`_meta\`, e \`server/discover\` diz o que o servidor oferece) e, para clientes mais antigos, ${legacy} pelo \`initialize\`.`,
    tools: "Ferramentas",
    hints: { read: "só lê", write: "muda o projeto", destructive: "remove ou substitui", idempotent: "mesmo resultado se repetida" },
    input: "Entrada",
    output: "O `structuredContent` dela segue um `outputSchema`.",
    none: "Sem entrada.",
    resources: "Recursos",
    resourcesIntro: "O que um agente lê sem chamar ferramenta, e anexa a um prompt. Além destes, cada requisito (`lastro://requirements/<code>`) e cada entrega aberta (`lastro://deliveries/<code>`) aparecem na lista.",
    templates: "Modelos",
    prompts: "Prompts",
    promptsIntro: "Os fluxos do Lastro, os mesmos que o plugin do Claude Code tem como skills e que o `lastro setup` escreve para cada agente.",
    argument: "Argumento",
    required: "obrigatório",
  },
} as const;

interface Property {
  type?: string;
  description?: string;
  enum?: unknown[];
}

function toolSection(tool: ReturnType<typeof toolList>[number], lang: Language): string {
  const t = TEXT[lang];
  const a = tool.annotations;
  const hints = [a.readOnlyHint ? t.hints.read : t.hints.write, a.destructiveHint ? t.hints.destructive : "", !a.readOnlyHint && a.idempotentHint ? t.hints.idempotent : ""].filter(Boolean);
  const schema = tool.inputSchema as { properties?: Record<string, Property>; required?: string[] };
  const props = Object.entries(schema.properties ?? {});
  const required = new Set(schema.required ?? []);
  return [
    `### ${code(tool.name)}`,
    "",
    `**${tool.title}** (${hints.join(", ")}). ${tool.description}`,
    "",
    ...(props.length
      ? [`${t.input}:`, "", ...props.map(([name, p]) => `- ${code(name)}${p.type ? ` (${p.type}${required.has(name) ? `, ${t.required}` : ""})` : required.has(name) ? ` (${t.required})` : ""}${p.description ? `: ${p.description}` : ""}${p.enum ? ` [${p.enum.join(", ")}]` : ""}`)]
      : [t.none]),
    ...("outputSchema" in tool && tool.outputSchema ? ["", t.output] : []),
  ].join("\n");
}

/** docs/mcp.md or docs/pt-BR/mcp.md, written from the MCP server's own lists. */
export function mcpReference(lang: Language): string {
  const t = TEXT[lang];
  const prompts = listPrompts().prompts;
  return `${[
    GENERATED[lang]("bun scripts/reference.ts"),
    "",
    `# ${t.title}`,
    "",
    t.intro,
    "",
    `## ${t.protocol}`,
    "",
    t.versions(MODERN_VERSIONS.join(", "), LEGACY_VERSIONS.join(", ")),
    "",
    `## ${t.tools}`,
    "",
    toolList().map((tool) => toolSection(tool, lang)).join("\n\n"),
    "",
    `## ${t.resources}`,
    "",
    t.resourcesIntro,
    "",
    ...fixedResources().map((r) => `- ${code(r.uri)}: **${r.title}**. ${r.description}`),
    "",
    `### ${t.templates}`,
    "",
    ...listTemplates().resourceTemplates.map((r) => `- ${code(r.uriTemplate)}: **${r.title}**. ${r.description}`),
    "",
    `## ${t.prompts}`,
    "",
    t.promptsIntro,
    "",
    prompts.map((p) => [`### ${code(p.name)}`, "", `**${p.title}**. ${p.description}`, ...(p.arguments?.length ? ["", ...p.arguments.map((arg) => `- ${t.argument} ${code(arg.name)}${arg.required ? ` (${t.required})` : ""}: ${arg.description}`)] : [])].join("\n")).join("\n\n"),
  ].join("\n")}\n`;
}
