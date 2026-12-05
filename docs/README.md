# Lastro documentation

[Português](pt-BR/README.md)

Lastro keeps an AI agent on the requirements: a requirement is done only when it has its origin (the requester's words, anchored in the source), its acceptance (criteria tied to tests) and its evidence (a run Lastro executed). Start with the [README](../README.md) for the quick start, then use these pages.

## Use it

| Page | What it has |
|---|---|
| [CLI reference](cli.md) | Every `lastro` command and option, `--json` and the exit codes |
| [MCP reference](mcp.md) | The tools an agent calls, with what each one only reads or changes, the resources and the six workflows as prompts |
| [REST API](api/openapi.json) | OpenAPI 3.1 for `/api/v1`, also served by every server at `/api/v1/openapi.json` |
| [Export file schemas](../packages/shared/schemas) | The JSON Schema of each `.lastro/` file: `lastro.yml`, requirements, decisions, questions, sources and the rest |
| [Example project](../examples/coupon) | A small repository with its `.lastro/`, to run the CLI and an agent on |
| [Changelog](../CHANGELOG.md) | Every release of the CLI, the server and the plugin, which share one version |

## How it is meant to work

The [product requirements](prd/README.md) describe Lastro in nine chapters: the [problem](prd/01-problem.md), [vision and scope](prd/02-vision-scope.md), the [dashboard](prd/03-dashboard.md), the [domain model](prd/04-domain-model.md), the [lifecycle and gates](prd/05-lifecycle-and-gates.md), [enforcement](prd/06-enforcement.md) on each agent, the [interfaces](prd/07-interfaces.md), the [integrations](prd/08-integrations.md) and the [architecture](prd/09-architecture-roadmap.md).

## Work on it

[Contributing](../CONTRIBUTING.md), [AGENTS.md](../AGENTS.md) for a coding agent, the [roadmap](../ROADMAP.md), the [code of conduct](../CODE_OF_CONDUCT.md) and the [security policy](../SECURITY.md). A language model finds its way from [llms.txt](../llms.txt).
