# Documentação do Lastro

[English](../README.md)

O Lastro mantém um agente de IA nos requisitos: um requisito só está pronto quando tem a origem (as palavras de quem pediu, ancoradas na fonte), o aceite (critérios ligados a testes) e a evidência (uma execução que o Lastro rodou). Comece pelo [README](../../README.pt-BR.md), com o começo rápido, e depois use estas páginas.

## Usar

| Página | O que tem |
|---|---|
| [Referência da CLI](cli.md) | Todos os comandos e opções do `lastro`, o `--json` e os códigos de saída |
| [Referência do MCP](mcp.md) | As ferramentas que um agente chama, com o que cada uma só lê ou muda, os recursos e os seis fluxos como prompts |
| [API REST](../api/openapi.json) | OpenAPI 3.1 do `/api/v1`, servido também por todo servidor em `/api/v1/openapi.json` |
| [Schemas dos arquivos do export](../../packages/shared/schemas) | O JSON Schema de cada arquivo do `.lastro/`: `lastro.yml`, requisitos, decisões, perguntas, fontes e o resto |
| [Projeto de exemplo](../../examples/coupon/README.pt-BR.md) | Um repositório pequeno com o seu `.lastro/`, para rodar a CLI e um agente |
| [Changelog](../../CHANGELOG.md) | Todas as versões da CLI, do servidor e do plugin, que têm uma versão só |

## Como ele funciona

Os [requisitos do produto](prd/README.md) descrevem o Lastro em nove capítulos: o [problema](prd/01-problem.md), a [visão e o escopo](prd/02-vision-scope.md), o [painel](prd/03-dashboard.md), o [modelo de domínio](prd/04-domain-model.md), o [ciclo de vida e os gates](prd/05-lifecycle-and-gates.md), a [garantia](prd/06-enforcement.md) em cada agente, as [interfaces](prd/07-interfaces.md), as [integrações](prd/08-integrations.md) e a [arquitetura](prd/09-architecture-roadmap.md).

## Trabalhar nele

[Como contribuir](CONTRIBUTING.md), o [AGENTS.md](../../AGENTS.md) para um agente de código, o [roadmap](../../ROADMAP.md), o [código de conduta](CODE_OF_CONDUCT.md) e a [política de segurança](SECURITY.md). Um modelo de linguagem se acha pelo [llms.txt](../../llms.txt).
