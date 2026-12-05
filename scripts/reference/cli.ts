import { EXIT_CODES } from "../../packages/cli/src/exit";
import { buildProgram } from "../../packages/cli/src/program";
import { code, GENERATED, type Language } from "./language";

// Commander's types, through the CLI that depends on it.
type Command = ReturnType<typeof buildProgram>;
type Option = Command["options"][number];
type Argument = Command["registeredArguments"][number];

type ExitName = (typeof EXIT_CODES)[number]["name"];

const TEXT = {
  en: {
    title: "CLI reference",
    intro: "Every `lastro` command, as `lastro <command> --help` prints it. Install it with `npm install -g @nakyo/lastro` (Node.js 20 or later).",
    global: "Global options",
    exits: "Exit codes",
    exitsIntro: "Every command ends with one of these, so a script or an agent can tell what happened without reading the text.",
    commands: "Commands",
    usage: "Usage",
    args: "Arguments",
    options: "Options",
    fallback: "",
    defaultIs: "default",
    required: "required",
  },
  "pt-BR": {
    title: "Referência da CLI",
    intro: "Todos os comandos do `lastro`, como `lastro <comando> --help` mostra. Instale com `npm install -g @nakyo/lastro` (Node.js 20 ou mais novo). As descrições vêm da própria CLI, em inglês.",
    global: "Opções globais",
    exits: "Códigos de saída",
    exitsIntro: "Todo comando termina com um destes, para um script ou um agente saber o que aconteceu sem ler o texto.",
    commands: "Comandos",
    usage: "Uso",
    args: "Argumentos",
    options: "Opções",
    fallback: "",
    defaultIs: "padrão",
    required: "obrigatória",
  },
} as const;

/** The exit codes in Portuguese: a test fails while a code has none. */
export const EXIT_MEANINGS_PT: Record<ExitName, string> = {
  OK: "feito: o comando fez o que diz, e um verify ou um gate passou",
  FAILED: "a resposta é não ou o trabalho falhou: verify ou gate vermelho, problemas que o doctor achou, aprovação recusada, testes que passam no código antigo",
  USAGE: "o comando foi usado errado: comando ou opção desconhecida, argumento faltando",
  REFUSED: "o servidor recusou o pedido ou falhou; o code do erro diz por quê (NOT_FOUND, CONFLICT, VALIDATION, FORBIDDEN...)",
  OFFLINE: "o servidor não respondeu: está fora do ar ou inalcançável",
  NOT_SET_UP: "falta configurar aqui: sem login (lastro login), sem .lastro/ (lastro init) ou sem vínculo (lastro link)",
};

const visible = (options: readonly Option[]) => options.filter((o) => !o.hidden);

/** Every command and subcommand, depth first, with the words that call it. */
function commandsOf(command: Command, path: string[] = []): { path: string[]; command: Command }[] {
  return command.commands.flatMap((sub) => [{ path: [...path, sub.name()], command: sub }, ...commandsOf(sub, [...path, sub.name()])]);
}

function argumentLine(argument: Argument) {
  const name = argument.required ? `<${argument.name()}${argument.variadic ? "..." : ""}>` : `[${argument.name()}${argument.variadic ? "..." : ""}]`;
  const choices = argument.argChoices ? ` (${argument.argChoices.join(", ")})` : "";
  return `- ${code(name)}${argument.description || choices ? `: ${argument.description}${choices}` : ""}`;
}

function optionLine(option: Option, lang: Language) {
  const shown = option.defaultValue !== undefined && option.defaultValue !== false && !option.negate;
  const extra = [option.mandatory ? TEXT[lang].required : "", shown ? `${TEXT[lang].defaultIs} ${code(String(option.defaultValue))}` : ""].filter(Boolean);
  return `- ${code(option.flags)}${option.description ? `: ${option.description}` : ""}${extra.length ? ` (${extra.join(", ")})` : ""}`;
}

function commandSection(path: string[], command: Command, lang: Language): string {
  const t = TEXT[lang];
  const name = ["lastro", ...path].join(" ");
  const args = command.registeredArguments;
  const options = visible(command.options);
  return [
    `### ${code(name)}`,
    "",
    ...(command.description() ? [command.description(), ""] : []),
    `${t.usage}: ${code(`${name} ${command.usage()}`)}`,
    ...(args.length ? ["", `${t.args}:`, "", ...args.map(argumentLine)] : []),
    ...(options.length ? ["", `${t.options}:`, "", ...options.map((o) => optionLine(o, lang))] : []),
  ].join("\n");
}

/** docs/cli.md or docs/pt-BR/cli.md, written from the commands themselves. */
export function cliReference(lang: Language): string {
  const t = TEXT[lang];
  const program = buildProgram();
  const exitRows = EXIT_CODES.map((e) => `| ${e.code} | ${code(e.name)} | ${lang === "en" ? e.meaning : EXIT_MEANINGS_PT[e.name]} |`);
  return `${[
    GENERATED[lang]("bun scripts/reference.ts"),
    "",
    `# ${t.title}`,
    "",
    t.intro,
    "",
    `## ${t.global}`,
    "",
    ...visible(program.options).map((o) => optionLine(o, lang)),
    "",
    `## ${t.exits}`,
    "",
    t.exitsIntro,
    "",
    lang === "en" ? "| Code | Name | Meaning |" : "| Código | Nome | Significado |",
    "|---|---|---|",
    ...exitRows,
    "",
    `## ${t.commands}`,
    "",
    commandsOf(program).map(({ path, command }) => commandSection(path, command, lang)).join("\n\n"),
  ].join("\n")}\n`;
}
