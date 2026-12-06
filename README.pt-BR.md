<p>
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/brand/readme-dark.svg">
    <img src="docs/brand/readme-light.svg" width="840" alt="Lastro">
  </picture>
</p>

**Requisitos, evidência e quality gates para desenvolvimento com IA. Sem lastro, não está pronto.**

[English](README.md) · **Português**

[![CI](https://github.com/srnakyo/lastro/actions/workflows/ci.yml/badge.svg)](https://github.com/srnakyo/lastro/actions/workflows/ci.yml)
[![npm](https://img.shields.io/npm/v/@nakyo/lastro?label=npm)](https://www.npmjs.com/package/@nakyo/lastro)
[![Release](https://img.shields.io/github/v/release/srnakyo/lastro)](https://github.com/srnakyo/lastro/releases)
[![OpenSSF Scorecard](https://api.scorecard.dev/projects/github.com/srnakyo/lastro/badge)](https://scorecard.dev/viewer/?uri=github.com/srnakyo/lastro)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

*lastro: aquilo que dá valor e garantia a alguma coisa.*

![O projeto abre nas entregas: cada uma onde está agora, sua linha de etapas e o que ainda falta](docs/screenshots/deliveries.png)

Com agentes de IA, escrever código deixou de ser o gargalo. O gargalo agora é o caminho entre o que foi pedido e o que foi entregue:

- o pedido chega em pedaços (mensagem, áudio, vídeo, documento, print);
- o agente preenche as lacunas por conta própria e não avisa;
- os testes confirmam a interpretação do agente, não a de quem pediu;
- o que foi combinado se perde entre sessões e compactações;
- quem pediu descobre a diferença em produção.

O Lastro é uma camada open source entre quem pede, o agente que escreve o código e quem aceita a entrega. Um requisito só está pronto quando tem três coisas:

1. **Origem.** A citação literal do pedido, com a âncora: seção, parágrafo, página, mensagem, minuto do vídeo. O Lastro confere a citação contra a fonte.
2. **Aceite.** Critérios com os exemplos e os números de quem pediu, cada um escrito como roteiro (o que fazer, o que deve aparecer e onde: numa tela, numa regra ou nos dados), que diz o teste a escrever. Mudar um requisito aprovado é uma revisão guardada com o motivo; depois do merge da entrega, critérios e testes ficam travados, para o agente não mexer neles sem deixar rastro: mudar um pede um destrave, que a auditoria registra.
3. **Evidência.** Uma execução feita pelo próprio Lastro, em todas as condições que o tipo do requisito exige, presa aos arquivos que ele toca. Quando esses arquivos mudam, a evidência vence.

## Como funciona

```mermaid
flowchart LR
  A["Material de quem pediu<br/>docx · pdf · conversa · áudio · vídeo"] --> B["Entrada<br/>fonte com âncoras e versões"]
  B --> C["Requisitos atômicos<br/>citação · campos obrigatórios · critérios"]
  C --> D{"Perguntas e decisões"}
  D --> T["Testes primeiro<br/>unidade · integração · Playwright"]
  T --> E["aprovado automaticamente<br/>(no primeiro verify)"]
  E --> F["Agente implementa<br/>(Claude Code, Codex, ...)"]
  F --> G["lastro verify<br/>fluxo de QA por tipo e condição"]
  G --> H{"Gate"}
  H -- vermelho --> F
  H -- verde --> I["PR · CI · Claude Ship"]
  I --> J["Relatório item a item e aceite"]
```

- **O Postgres é a verdade, e o git recebe a exportação.** Um servidor auto-hospedado guarda todos os projetos. `lastro export` grava um retrato determinístico em `.lastro/`, revisado no mesmo PR que o código.
- **Sem LLM dentro.** Quem pensa é o agente que você já usa. O Lastro guarda, cobra e confere. Sem chave de API, sem custo de token, sem mandar dado de cliente para lugar nenhum.
- **Trabalho em entregas.** Cada trabalho pedido é uma entrega que passa por escopo, critérios, plano em ondas, construção, teste local, revisão, merge e produção, volta por volta: o projeto abre nelas, cada uma mostrando onde está agora e o que ainda falta, e o agente avança enquanto o painel acompanha ao vivo. Enquanto constrói, um gate vermelho avisa e as conferências rodam nos arquivos tocados; a revisão roda tudo uma vez, e o merge trava o que foi entregue.
- **Nada espera uma pessoa.** O Lastro aprova e inicia um requisito sozinho no primeiro verify, quando a especificação está completa e todo critério tem seus testes; vale a versão mais recente de cada fonte. O agente destrava, responde, confirma decisões, assina etapas manuais e registra aceites sozinho, com o motivo dele, e a auditoria guarda quem fez o quê para você revisar no painel. Ele só pergunta a você o que fugiu do escopo ou é ambíguo. Só a segurança da conta (tokens, membros, autorizar um login), afrouxar uma regra de teste e o OK do merge ficam com uma pessoa logada.
- **Testes que provam alguma coisa.** Cada tipo de requisito diz quais testes precisa (unidade, integração, ponta a ponta com Playwright, em cada condição) e quanto do código que ele toca os testes precisam executar (cobertura de funções e linhas, lida do LCOV). O teste precisa falhar numa execução do Lastro antes de passar, e os números de quem pediu precisam estar nele. O requisito só fica verificado quando tudo isso vale. Os testes rodam no ambiente de dev: o que só homologação ou produção conferem vai no critério, em uma linha para você (`lastro req elsewhere`), e o `lastro req work` sugere os testes que ainda faltam a um requisito, um por linha.
- **Agnóstico.** Claude Code primeiro, com CLI e servidor MCP para qualquer agente, em qualquer stack cujos testes gerem JUnit e cujos linters gerem SARIF.

## Em uso

**O que está rodando agora.** Cada projeto com um agente trabalhando flutua como uma aba no canto inferior direito de toda tela, o mais recente à direita. A aba abre a entrega atual do projeto, e a entrega mostra as máquinas em que os agentes rodam, com as vagas em uso.

![Os projetos rodando agora como abas no canto inferior direito; uma abre a entrega e as máquinas dos agentes](docs/gifs/running-now.gif)

**Uma entrega em detalhe.** Quanto ela já andou no todo, os críticos que leram cada etapa, cada onda abrindo nos critérios marcados pelos testes, e o roteiro de teste com quanto tempo levam os passos que faltam e ABRIR na tela.

![Uma entrega em construção: progresso geral, críticos, uma onda aberta nos critérios e o roteiro com ABRIR](docs/gifs/delivery.gif)

**O escopo, portão por portão.** As cinco perguntas de escopo fecham em ordem: responder a que está em pergunta fecha o portão dela e abre o próximo.

![Responder a pergunta de escopo da vez fecha o portão dela e abre o próximo](docs/gifs/scope.gif)

**O OK para o merge.** O pull request no head que a revisão leu, sem conflito e com o CI verde. Uma pessoa dá o OK para aquele SHA, nunca um agente, e a entrega pode ir para o merge; o cartão traz os comandos para fazer o merge naquele head, registrar e desfazer.

![No merge, uma pessoa dá o OK para o head revisado e todas as condições ficam cumpridas](docs/gifs/merge.gif)

**A conferência em produção, ao vivo.** Onde roda, com qual conta de teste, em qual commit, cada passo automatizado conforme o agente registra; quando o último passa, a entrega está concluída.

![A conferência em produção: o último passo automatizado passa ao vivo e a entrega é concluída](docs/gifs/production.gif)

## O painel

| | |
|---|---|
| ![Uma entrega: as etapas feitas uma vez e a cada volta, AGORA e FALTA, as ondas e o que aconteceu](docs/screenshots/delivery.png) | ![Visão geral do projeto: onde ele está, o que fazer agora e quem faz, depois cobertura, testes, execuções e atividade](docs/screenshots/overview.png) |
| **Entregas:** quanto cada uma já andou, a linha de etapas, feitas uma vez e de novo a cada volta, o que está fazendo AGORA e o que FALTA, o escopo em portões, as ondas, os críticos, o roteiro de teste para conferir passo a passo, o merge com o pull request e a conferência em produção, acompanhado ao vivo | **Visão geral:** onde o projeto está, o que fazer agora e quem faz, cobertura, testes, execuções e atividade |
| ![Um requisito: a citação ao lado da fonte, critérios, fluxo de QA e gate](docs/screenshots/requirement.png) | ![Catálogo de testes com histórico, instáveis e órfãos](docs/screenshots/tests.png) |
| **Requisitos:** a citação ao lado do trecho da fonte, campos, critérios como roteiro, revisões, testes por nível, o fluxo de QA ao vivo e o que ainda trava | **Testes:** todo teste visto numa execução, histórico, instáveis, órfãos e critérios sem teste |
| ![Uma execução com as etapas por condição e o teste que falhou](docs/screenshots/run.png) | ![Diagramas: fluxo de QA, rastreabilidade, mapa de módulos e ciclo de vida](docs/screenshots/diagrams.png) |
| **Execuções:** etapas por condição, resultados dos testes, apontamentos SARIF, saída e comparação com a execução anterior | **Diagramas:** fluxos de QA por tipo, rastreabilidade da fonte ao teste, mapa de módulos e ciclo de vida, gerados dos dados |
| ![Editor visual dos fluxos de QA](docs/screenshots/flow-editor.png) | ![Sessões de agente com ações recusadas e paradas seguradas](docs/screenshots/agents.png) |
| **Configurações:** as regras dos testes (vermelho antes do verde, os números de quem pediu, cobertura), níveis de teste por tipo, editor visual de fluxos de QA, condições, comandos e gate; tokens de acesso; membros | **Agentes:** o que cada agente fez em cada sessão, ações recusadas e paradas seguradas pelo gate |

E mais: uma página Como funciona e ajuda em linguagem simples em cada termo, fontes com versões e trechos ancorados, pacotes, decisões e perguntas, bugs com triagem e cobrança, glossário, invariantes e contrato de layout, auditoria só de inclusão, tema claro e escuro, inglês e português.

A **documentação** é gerada dos dados em Markdown, HTML e PDF, e cada documento diz de qual commit e data veio: visão geral, requisitos por pacote, regras de negócio e invariantes, arquitetura, decisões, plano de testes, casos de teste, relatório de qualidade, histórico de entregas, diagramas e um relatório de entrega para quem pediu. `lastro report <PKG>` grava o relatório item a item de um pacote, na ordem e na numeração de quem pediu.

![O documento de plano de testes com os diagramas dos fluxos de QA](docs/screenshots/docs.png)

## Três níveis de garantia

| Nível | Como |
|---|---|
| Orientação | O contexto do projeto (requisitos ativos, critérios, glossário, invariantes, decisões, perguntas abertas) volta ao agente no início de toda sessão e depois de toda compactação |
| Controle | Hooks do Claude Code: o agente não encerra a resposta enquanto pode corrigir um gate vermelho, não edita teste travado nem a exportação `.lastro/` |
| Bloqueio externo | `lastro gate` num hook `pre-push` e como check obrigatório no CI (GitHub Action incluída) |

## Começando

**Experimente antes**, com dados de demonstração e nada para configurar: `curl -fsSLO https://raw.githubusercontent.com/srnakyo/lastro/main/docker/compose.demo.yml && docker compose -f compose.demo.yml up -d`, depois abra http://localhost:4317 e entre como `dev@lastro.local` / `lastro-dev-password`. É uma demonstração: as senhas dela são públicas, então deixe só na sua máquina. O [`examples/coupon`](examples/coupon/README.pt-BR.md) é um projeto pequeno para rodar a CLI e um agente.

**1. Servidor** (painel, API e endpoint MCP), numa máquina com Docker. Sem clonar e sem build: as imagens são publicadas para amd64 e arm64 em `ghcr.io/srnakyo/lastro`.

```bash
mkdir lastro && cd lastro
curl -fsSLO https://raw.githubusercontent.com/srnakyo/lastro/main/docker/compose.prod.yml
curl -fsSL https://raw.githubusercontent.com/srnakyo/lastro/main/.env.example -o .env
# no .env: LASTRO_URL, BETTER_AUTH_SECRET (openssl rand -base64 32) e POSTGRES_PASSWORD
docker compose -f compose.prod.yml up -d
```

Abra o `LASTRO_URL`, crie sua conta e o workspace, depois um projeto (**Projetos › Novo projeto**). `LASTRO_VERSION` no `.env` fixa uma versão; para atualizar, `docker compose -f compose.prod.yml pull && docker compose -f compose.prod.yml up -d`. A partir de um clone, o `docker/compose.build.yml` constrói as imagens.

**2. CLI** no seu repositório:

```bash
npm install -g @nakyo/lastro
lastro login --url https://lastro.exemplo.com   # abre o navegador: você autoriza esta máquina, uma vez
lastro init meu-app           # liga esta pasta ao projeto
lastro intake "pedido v4.docx"
lastro pending
lastro verify REQ-K7Q2M
lastro gate
lastro docs build --format md,pdf --lang pt-BR
lastro install-hooks          # o pre-push do git roda lastro gate
```

A CLI, o servidor e o plugin têm uma versão só, listada no [CHANGELOG](CHANGELOG.md). Toda resposta do servidor diz a versão dele, e a CLI avisa uma vez quando os dois são de minors diferentes.

**3. O seu agente.** O Claude Code usa o plugin:

```
/plugin marketplace add srnakyo/lastro
/plugin install lastro@lastro
```

O plugin usa o `lastro login` da máquina. Ele traz os hooks, o servidor MCP `lastro` e as skills `/lastro:start`, `/lastro:intake`, `/lastro:spec`, `/lastro:build`, `/lastro:report` e `/lastro:triage`. Para o Codex, o Gemini CLI ou o Cursor, rode `lastro setup codex` (ou `gemini`, `cursor`) no repositório: ele escreve as instruções do agente, o servidor MCP, os hooks e os fluxos, com as mesmas regras. Qualquer outro cliente MCP se conecta pelo `lastro mcp` (stdio) ou pelo `/api/mcp` em HTTP com token Bearer; o servidor está no MCP Registry como `io.github.srnakyo/lastro`.

**4. CI e revisão:** a [GitHub Action](packages/adapters/github-action) roda `lastro verify` e `lastro gate`, com resumo no job. Os [modelos do Claude Ship](packages/adapters/claude-ship) trazem um `REVIEW.md` para o Claude Code Review e uma política do Claude Approvals com o classificador `lastro_scope`.

**Referências:** todos os comandos com `--json` e os códigos de saída na [referência da CLI](docs/pt-BR/cli.md); as ferramentas, recursos e prompts na [referência do MCP](docs/pt-BR/mcp.md); a API REST em [OpenAPI](docs/api/openapi.json), servida também em `/api/v1/openapi.json`; os [JSON Schemas](packages/shared/schemas) dos arquivos do export; e o [llms.txt](llms.txt) para um modelo de linguagem se achar.

### Como a CLI se conecta

**Um login por máquina.** O `lastro login` abre o painel no navegador, mostra um código para você comparar com o do terminal e pede para você **Autorizar**. A máquina recebe um token de agente que vale para todos os projetos do workspace, guardado em `~/.config/lastro/credentials.json`, fora de qualquer repositório. Cada repositório diz qual é o seu projeto (`server.project` no `.lastro/lastro.yml`, gravado pelo `lastro init`), então o mesmo login vale em todos os repositórios e nada é trocado entre eles.

**Por que token, mesmo no localhost.** O token diz ao Lastro quem está chamando: você, no painel, ou o agente, pela CLI e pelo Claude Code. Toda ação fica registrada em nome do token que a fez, então a auditoria mostra o que o agente fez sozinho e o que você fez. Criar tokens, gerenciar membros e autorizar um login ficam com você, logado no navegador: o agente não consegue dar credenciais novas a si mesmo, no localhost como num servidor.

**A IA monta o projeto.** Diga "vamos usar o Lastro" no Claude Code: o `/lastro:start` do plugin roda o `lastro init`, que cria o projeto no servidor quando ele não existe (sempre com as regras de teste rígidas), liga a pasta e grava o `.lastro/`, e depois traz os seus documentos como fontes. O agente também monta os comandos e fluxos de QA; toda mudança nas regras, para endurecer ou afrouxar, fica na auditoria com quem fez.

**Token à mão** é para o que não tem navegador. Em **Configurações gerais › Tokens de acesso**: um token para todos os projetos, para o CI (`LASTRO_URL` e `LASTRO_TOKEN` como segredos) ou para o `lastro login --token` num servidor. Nas **Configurações › Tokens de acesso** de um projeto: um token que vale só nele; a CLI guarda esse token para o projeto e usa na pasta dele. Token de pessoa age como você no terminal. Revogue qualquer token nos mesmos lugares.

## Desenvolvimento

Precisa de [Bun](https://bun.sh) 1.4, Node 22 ou mais novo e Postgres 16 (ou `docker compose -f docker/compose.dev.yml up -d`).

```bash
bun install
cp .env.example .env                      # aponte LASTRO_DATABASE_URL e LASTRO_TEST_DATABASE_URL para o seu Postgres
(cd packages/database && bunx prisma migrate deploy && bunx prisma generate)
(cd apps/web && bun run dev)              # http://localhost:4317
bun scripts/seed-dev.ts                   # dev@lastro.local / lastro-dev-password, com o projeto shop-demo
bun scripts/screenshots.ts                # as imagens do README e, num banco de demonstração, os GIFs (scripts/gifs.ts)
bun run test                              # testes de unidade e integração no banco lastro_test
bunx playwright test                      # as telas de verdade, no computador e no celular
bunx eslint . && bun audit
```

| Pasta | O que é |
|---|---|
| `apps/web` | Painel, API REST (`/api/v1`) e endpoint MCP (`/api/mcp`): TanStack Start |
| `packages/core` | Serviços de domínio, uma pasta por domínio; toda operação recebe o projeto |
| `packages/database` | Esquema e migrações do Prisma, auditoria só de inclusão garantida por trigger |
| `packages/shared` | Contratos zod usados pela API, pela CLI, pelo MCP e pela exportação |
| `packages/cli` | O comando `lastro`; fala com a API, nunca com o banco |
| `packages/runner` | Roda os comandos do projeto por condição, lê JUnit e SARIF |
| `packages/intake` | Extratores de fonte: Markdown, DOCX com as imagens na ordem, PDF, conversas exportadas, áudio e vídeo |
| `packages/storage` | Armazenamento local ou compatível com S3 para fontes, imagens e documentos |
| `packages/docs` | Geradores dos documentos e dos diagramas Mermaid, renderização em HTML e PDF |
| `packages/adapters` | Plugin do Claude Code, hook do git, GitHub Action, modelos do Claude Ship |

O [PRD](docs/pt-BR/prd/README.md) descreve o produto: o problema, o modelo de dados, o ciclo de vida, os fluxos de QA e a arquitetura. O [ROADMAP](ROADMAP.md) acompanha a construção. [`.lastro/`](.lastro) é o próprio Lastro, descrito no formato dele.

## Contribuindo

Issues e pull requests são bem-vindos: conte como a distância entre pedido e entrega aparece no seu dia a dia, ou proponha um adaptador para o seu agente ou stack. O [guia de contribuição](docs/pt-BR/CONTRIBUTING.md) diz como preparar o ambiente, as regras que o código segue e o que um pull request precisa; dúvidas e ideias vão para as [Discussions](https://github.com/srnakyo/lastro/discussions). Todos seguem o [Código de Conduta](docs/pt-BR/CODE_OF_CONDUCT.md), e vulnerabilidades são relatadas em particular, como diz a [política de segurança](docs/pt-BR/SECURITY.md).

## Licença

[MIT](LICENSE)
