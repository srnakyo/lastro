# 7. Interfaces

O Lastro tem quatro portas para o mesmo núcleo: a CLI para agentes, pessoas e scripts, o servidor MCP para agentes, o painel para ver, decidir e gerar documentação, e os relatórios para quem pediu. O painel tem capítulo próprio: [Painel, documentação e diagramas](03-dashboard.md).

As três primeiras passam pela API HTTP do servidor do Lastro e pelos mesmos serviços do núcleo. Nenhuma delas abre o banco por conta própria.

## CLI

### Projeto

| Comando | O que faz |
|---|---|
| `lastro login [--url] [--token]` | Conecta a máquina ao servidor do Lastro: a pessoa autoriza no navegador (o mesmo código dos dois lados) e a máquina guarda um token de agente que vale para todos os projetos do workspace, fora do repositório. `--token` recebe um token criado à mão, para o CI ou uma máquina sem navegador |
| `lastro link [<projeto>]` | Liga o repositório a um projeto do servidor e grava a chave dele no `lastro.yml` |
| `lastro init` | Cria o projeto no servidor, liga o repositório a ele e grava o primeiro `.lastro/` com `lastro.yml`, glossário e contrato de layout vazios, e o `.gitignore` da pasta `.out/`. Num repositório que já chega com o seu `.lastro/` (um clone, um exemplo) e cujo projeto o servidor não tem, cria o projeto a partir desse `.lastro/` |
| `lastro setup claude\|codex\|gemini\|cursor\|git\|github` | Liga um agente, ou o git e o GitHub, ao Lastro neste repositório: instruções, servidor MCP, hooks e fluxos de cada nível. Rodar de novo atualiza só a parte do Lastro |
| `lastro doctor` | Confere configuração, schemas, hooks instalados e comandos do projeto |

### Entrada de material

| Comando | O que faz |
|---|---|
| `lastro intake <arquivo ou pasta>` | Envia o material ao servidor, que registra a fonte, guarda o binário, extrai o texto e o quebra em trechos com âncoras. Se já existe fonte com o mesmo título, cria a nova versão com `supersedes` |
| `lastro source diff <SRC> <SRC>` | Diferença entre duas versões, com os requisitos afetados |
| `lastro source final <SRC>` | Marca a fonte como final. A versão mais recente vale de qualquer jeito |

O Lastro não chama LLM. A quebra da fonte em requisitos atômicos é feita pelo agente via MCP (`lastro_propose_requirements`), e os itens nascem `captured`.

### Requisitos, decisões e perguntas

| Comando | O que faz |
|---|---|
| `lastro req new\|edit\|show\|list` | Cria, edita, mostra e lista requisitos, com filtros por estado, tipo e pacote |
| `lastro req work <REQ>` | Diz em qual requisito você trabalha (os arquivos que você muda contam para ele) e sugere os testes, uma linha por critério sem teste: o nível, a pasta e o nome com a marca `REQ-XXXXX AC-n` que liga o teste |
| `lastro req update <REQ> <arquivo\|-> [--reason "<motivo>"]` | Muda a spec a partir de um patch em YAML ou JSON (critérios como `does`, `shows`, `checks`). Depois da aprovação é uma revisão, guardada com o motivo |
| `lastro req elsewhere <REQ> <AC> "<conferência>"` | Anota no critério, em uma linha, o que o desenvolvedor confere fora do dev (homologação, produção). Não trava nada |
| `lastro diagram put <nome> --title "…" --file <arquivo.mmd>` | Desenha ou atualiza um diagrama do sistema em Mermaid (arquitetura, fluxo, modelo de dados); `lastro diagram list` e `lastro diagram rm <nome>` |
| `lastro pending [PKG]` | Só o que não chegou em `verified`, agrupado por motivo: falta campo, pergunta aberta, aguardando aprovação, em implementação, gate vermelho |
| `lastro ask <REQ> "<pergunta>" [--blocks]` | Abre pergunta |
| `lastro answer <Q> "<resposta>" --source <SRC@âncora>` | Registra a resposta que o desenvolvedor ou quem pediu deu e cria a decisão `client_answer` |
| `lastro decide <REQ> "<decisão>" --reason "<motivo>"` | Registra decisão |
| `lastro decision confirm\|merge\|overturn <DEC>` | Confirma uma decisão, junta com a que ela repete, ou derruba |
| `lastro approve <REQ\|PKG>` | Aprova à mão (o Lastro aprova sozinho no primeiro verify). Não trava nada: os critérios travam no merge da entrega |
| `lastro unlock <REQ> --reason "<motivo>"` | Destrava um requisito entregue: uma revisão com o motivo, e o requisito volta para construção. Com registro na auditoria |
| `lastro drop <REQ> --reason "<motivo>"` | Tira o item do escopo |

### Verificação e entrega

| Comando | O que faz |
|---|---|
| `lastro start <REQ>` | Passa para `building` e registra a branch |
| `lastro verify [REQ\|PKG\|DLV] [--review]` | Roda as etapas automáticas do fluxo, em cada condição exigida, e grava a evidência. Enquanto constrói, typecheck e lint conferem só os arquivos tocados; `--review` roda tudo uma vez |
| `lastro check <REQ> <etapa> --pass\|--fail --by <papel> --ref "<referência>"` | Assina uma etapa manual, com onde ela foi aprovada |
| `lastro gate [--session\|--changed\|--ci\|--pre-push\|--warn] [REQ]` | Avalia o gate. Sai com código 0 só se passar. Em `--ci` roda tudo de novo; em `--pre-push` segura só um push para uma branch de merge; em `--warn` diz o que está vermelho e sai com 0 |
| `lastro package new\|close\|show` | Gerencia rodadas de entrega |
| `lastro report <PKG> [--format md\|html\|pdf] [--audience client\|dev]` | Relatório item a item |
| `lastro accept <REQ\|PKG> --ref "<referência>"` | Registra o aceite de quem pediu |
| `lastro incident new "<reclamação>" --source <SRC@âncora>` | Registra incidente e reabre o requisito |
| `lastro incident triage <INC> --triage bug --cause spec_gap --billing courtesy` | Registra a triagem, a causa e a cobrança |

### Entregas

| Comando | O que faz |
|---|---|
| `lastro dlv list [--all]` | As entregas em andamento (`--all`: as fechadas também), cada uma com a etapa, a volta e o que falta |
| `lastro dlv new "<título>" [--goal "<texto>"] [--req <REQ>...]` | Começa uma entrega para um trabalho pedido |
| `lastro dlv show <DLV>` | As etapas, AGORA, FALTA e as ondas, como o painel mostra |
| `lastro dlv script <DLV>` | O roteiro de teste: cada critério como um passo (fazer, deve aparecer), com as conferências |
| `lastro dlv answer <DLV> <pergunta> "<resposta>"` | Responde uma pergunta de escopo: `problem`, `scope`, `rules`, `trust` ou `size` |
| `lastro dlv add\|remove <DLV> <REQ>...` | Põe requisitos na entrega ou tira |
| `lastro dlv plan <DLV> <REQ,REQ> <REQ>...` | Planeja a volta em ondas, cada uma uma lista separada por vírgulas |
| `lastro dlv next <DLV> [--commit <sha>] [--ref <referência>]` | Avança quando a etapa está pronta; depois de uma falha, abre a próxima volta. No merge, diz onde foi feito |
| `lastro dlv back <DLV> --reason "<motivo>" [--to <etapa>]` | Volta para uma etapa anterior; a partir da construção, uma volta nova |
| `lastro dlv check <DLV> <REQ> <AC> --pass\|--fail [--note "<texto>"] [--via <teste>]` | Marca um passo do roteiro no teste local ou em produção; `--all` marca todos os passos como aprovados |
| `lastro dlv verdict <DLV> --approve\|--changes [--note "<texto>"]` | O parecer da revisão sobre a volta |
| `lastro dlv critic <DLV> <crítico> --running\|--ok\|--changes [--note "<texto>"] [--stage <etapa>]` | O que um crítico com contexto limpo disse de uma etapa; enquanto não disser ok, segura a etapa |
| `lastro dlv pr <DLV> <url> --head <sha> [--number <n>] [--mergeable clean\|conflict] [--ci passed\|failed\|pending\|none] [--rollback "<texto>"]` | O pull request da volta, enviado de novo quando o head, o CI ou os conflitos mudam |
| `lastro dlv prod start\|end <DLV> [--account <nome>] [--url <url>] [--step <REQ:AC>...]` | Começa e termina a conferência automatizada em produção |

### Servidor, documentação e exportação

| Comando | O que faz |
|---|---|
| `lastro export [--config]` | Grava o retrato determinístico do projeto em `.lastro/`, para revisão no PR e para o gate offline. Um lastro.yml alterado no repositório é mantido (`--config` grava o do servidor). Cada arquivo diz na primeira linha o JSON Schema dele, e o editor valida e completa o YAML |
| `lastro autostart ["<comando>"] [--cwd <pasta>] [--off]` | Guarda como subir um servidor local: a CLI sobe de novo quando o encontra fora do ar |
| `lastro sync` | Manda as execuções guardadas enquanto o servidor estava fora |
| `lastro import [<pasta>]` | Carrega um retrato `.lastro/` no servidor, mostrando antes o que vai mudar |
| `lastro mcp` | Liga o stdio do agente à rota `/api/mcp` do servidor, com o token |
| `lastro docs build [--format md\|html\|pdf] [--out docs/lastro]` | Gera a documentação do projeto a partir dos dados |
| `lastro token create --name ci` | Cria um token de API para o CI ou para um agente, com o token de uma pessoa: a segurança da conta fica com uma pessoa. O token aparece uma vez só; o servidor guarda o hash |

### Saída para scripts e agentes

Todo comando aceita `--json`: a resposta vira um valor JSON só na saída padrão, e um erro vira `{"error": {message, code, exit}}`. Todo comando termina com um código de saída documentado: 0 feito, 1 a resposta é não (gate vermelho, aprovação recusada), 2 uso errado, 3 o servidor recusou, 4 o servidor não respondeu, 5 falta configurar (login, `lastro init` ou `lastro link`). A referência de todos os comandos é escrita a partir da própria CLI: [referência da CLI](../cli.md).

O servidor não é um comando da CLI. Ele é a aplicação web, que sobe com Docker (`docker compose -f docker/compose.prod.yml up -d`), e as migrações do banco rodam no serviço `migrate` antes de o `web` subir.

## Servidor MCP

O servidor MCP é a rota JSON-RPC `/api/mcp` do servidor do Lastro, com um token Bearer. Para os agentes que só falam stdio, `lastro mcp` faz a ponte. As etapas de `lastro_verify` rodam na máquina do agente, pela ponte, que envia a evidência ao servidor.

Ele fala a versão 2026-07-28 do MCP, em que cada pedido diz a versão e `server/discover` diz o que o servidor oferece, e as versões anteriores pelo `initialize`. Cada ferramenta diz se só lê, se muda o projeto e se remove alguma coisa, e as que devolvem dados devolvem também `structuredContent`. Os fluxos do Lastro (start, intake, spec, build, report e triage) são os prompts do servidor. A [referência do MCP](../mcp.md) é escrita a partir do próprio servidor.

Ferramentas para o agente. Nenhuma delas aprova, aceita, destrava ou assina etapa manual.

| Ferramenta | Para quê |
|---|---|
| `lastro_context` | Pacote ativo, requisitos `approved` e `building`, glossário, invariantes, contrato de layout, decisões recentes, perguntas abertas |
| `lastro_get_requirement` | O requisito inteiro, com a citação e o trecho da fonte ao redor da âncora |
| `lastro_list` | Requisitos por estado, tipo e pacote |
| `lastro_get_source` | Trecho de uma fonte por âncora |
| `lastro_propose_requirements` | Propõe itens a partir de uma fonte. Nascem `captured` e precisam de citação literal |
| `lastro_update_requirement` | Preenche campos de spec. Não muda estado para `approved`. Depois da aprovação, com um `reason`: uma revisão |
| `lastro_record_decision` | Registra suposição ou decisão (`decided_by: agent`, `status: proposed`) |
| `lastro_ask` | Abre pergunta para o dev ou para quem pediu |
| `lastro_link_test` | Liga um teste a um critério de aceite |
| `lastro_start` | Passa um requisito `approved` para `building` |
| `lastro_verify` | O Lastro roda as etapas e devolve o que falhou, por etapa e condição |
| `lastro_gate_status` | O que falta para o gate passar |
| `lastro_submit` | O agente declara que terminou. Se o gate não passa, a resposta diz o que falta e o hook de fim bloqueia |
| `lastro_pause` | Registra pausa com motivo, para o hook de fim não bloquear |
| `lastro_triage_incident` | Propõe triagem e causa de um incidente; o `lastro incident triage` registra |
| `lastro_glossary` | Busca de termos e invariantes |
| `lastro_deliveries`, `lastro_delivery` | As entregas em andamento, e uma entrega com as etapas, o que falta, as ondas e o roteiro |
| `lastro_delivery_create`, `_answer`, `_items`, `_plan` | Começar uma entrega, responder o escopo, pôr ou tirar requisitos, planejar as ondas |
| `lastro_delivery_next`, `_back` | Avançar (ou abrir a próxima volta depois de uma falha), voltar com um motivo |
| `lastro_delivery_check`, `_verdict` | Marcar um passo do roteiro, dar o parecer da revisão |
| `lastro_delivery_critique`, `_pull_request`, `_production` | O parecer de um crítico sobre uma etapa, o pull request da volta, o começo e o fim da conferência em produção. O OK para o merge não é ferramenta: uma pessoa dá no painel |

Recursos MCP: `lastro://context`, `lastro://requirements`, `lastro://deliveries`, `lastro://glossary`, cada requisito (`lastro://requirements/<código>`) e cada entrega aberta (`lastro://deliveries/<código>`).

## API

A API REST fica em `/api/v1`, com um token Bearer. Ela se descreve em OpenAPI 3.1 em `/api/v1/openapi.json`, sem token, escrita a partir das rotas e dos schemas que elas validam, e a cópia fica no repositório em `docs/api/openapi.json`. Toda resposta diz a versão do servidor no cabeçalho `x-lastro-version`, e a CLI avisa uma vez quando o servidor roda outra série. O servidor serve também o `/llms.txt`, o mapa do Lastro para modelos de linguagem.

## Painel

O painel, os diagramas vivos e a documentação gerada estão em [Painel, documentação e diagramas](03-dashboard.md).

## Relatórios

| Relatório | Para quem | Conteúdo |
|---|---|---|
| Entrega do pacote | Quem pediu | Item a item, na numeração da fonte: pedido literal, situação, o que foi feito, o que decidimos, onde ver, prints |
| Aguardando resposta | Quem pediu | Só as perguntas abertas, cada uma com o trecho do pedido que a originou |
| Técnico | Dev e revisor | Evidência por requisito, comandos, commits, condições, travamentos, incidentes e regressões |
| Incidentes do período | Dev | Triagem, causa e cobrança, para a conversa comercial |

Formatos: Markdown, HTML e PDF. O visual do PDF é configurável (logo, cores e capa do desenvolvedor). Os relatórios fazem parte da [documentação gerada](03-dashboard.md#documentação-gerada).

## Entrada de material

| Fonte | Como entra |
|---|---|
| DOCX | Texto e imagens **na ordem em que aparecem**, com âncora por parágrafo e por imagem. A imagem nunca se separa do parágrafo dela |
| PDF | Texto por página e bloco. Páginas que são só imagem viram artefato com âncora de página |
| Conversa | Exportação de WhatsApp e Telegram (texto) e adaptadores para fontes ao vivo. Inclui as respostas de quem desenvolve, marcadas como `from: dev`, porque elas mudam o sentido do pedido. Mensagem citada e encaminhada mantém o vínculo |
| Áudio | Transcrição por um comando configurável (por exemplo, Whisper local). Sem frase sugerida no prompt da transcrição. A fonte fica `machine_transcript: true` |
| Vídeo | Transcrição com tempo e quadros extraídos (ffmpeg) nos pontos citados |
| Imagem, print | Vira artefato. Pode ser `visual_ref` |
| Reunião | Transcrição, como áudio |

Regras da entrada:

- A âncora de cada trecho é estável. Uma nova versão da fonte não muda as âncoras da anterior.
- Fonte com o mesmo título de outra vira nova versão, nunca substituição silenciosa.
- O Lastro só extrai e guarda. Interpretar e confirmar são tarefas do agente, e o desenvolvedor revisa no painel.
