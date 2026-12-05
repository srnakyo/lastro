# 5. Ciclo de vida, gate e fluxos de QA

## Estados de um requisito

```mermaid
stateDiagram-v2
  [*] --> captured
  captured --> specified: campos obrigatórios + citação + sem pergunta que trava
  specified --> approved: todo critério tem seus testes (primeiro verify)
  approved --> building: o mesmo verify, ou lastro start
  building --> verified: gate passa no commit atual
  verified --> building: arquivo tocado mudou (evidência vencida)
  verified --> previewed: prévia aprovada (só tipos que exigem)
  verified --> delivered: entrou na branch principal
  previewed --> delivered: entrou na branch principal
  delivered --> accepted: aceite de quem pediu
  delivered --> reopened: incidente
  accepted --> reopened: incidente
  reopened --> building: triagem feita
  captured --> dropped
  specified --> dropped
  approved --> dropped
```

| Estado | Significa | Quem move |
|---|---|---|
| `captured` | Item extraído da fonte, ainda incompleto | Agente ou pessoa |
| `specified` | Campos obrigatórios do tipo preenchidos, citação ancorada, nenhuma pergunta que trava em aberto | Lastro, quando as condições batem |
| `approved` | Spec aceita para implementação | Lastro, no primeiro verify depois que todo critério tem seus testes; ou `lastro approve`, pelo agente ou por uma pessoa |
| `building` | Em implementação, com branch registrada | Lastro, nesse mesmo verify; ou `lastro start` |
| `verified` | Gate verde no commit atual | Lastro |
| `previewed` | Prévia visual aprovada por quem tem que aprovar | Quem registra a aprovação, agente ou pessoa, com a referência |
| `delivered` | O commit verificado está na branch principal (ou na tag de release) | Lastro, lendo o git |
| `accepted` | Quem pediu aceitou | Quem registra o aceite, agente ou pessoa, com a referência |
| `reopened` | Um incidente voltou a abrir o item | Lastro, ao registrar o incidente |
| `dropped` | Saiu do escopo, com motivo | Agente ou pessoa, com o motivo |

**Pendente é só o que não chegou em `verified`.** O painel e o comando `lastro pending` nunca listam item verificado como pendência, nem "falta subir para produção".

## O que libera cada passagem

### `captured` → `specified`

- Todos os campos obrigatórios do tipo estão preenchidos.
- Toda `quote` existe literalmente no texto extraído da fonte, na âncora indicada. O Lastro confere. Citação inventada é recusada.
- Nenhuma pergunta com `blocks: true` está aberta.
- Se a fonte é `machine_transcript: true`, a citação foi conferida com a gravação, pelo agente ou por uma pessoa.

### `specified` → `approved`

- O Lastro aprova sozinho, no primeiro `lastro verify` do requisito, quando nada o segura e todo critério tem seus testes (nos níveis que o tipo pede, quando `tests.strict` está ligado). A mesma execução liga os testes pelo nome, registra o vermelho deles e inicia o requisito.
- `lastro approve REQ-K7Q2M`, ou o pacote inteiro (`lastro approve PKG-2R8XW`), faz isso à mão: o agente ou uma pessoa, com registro na auditoria (ver [Como obrigar o agente a seguir](06-enforcement.md)).
- Vale a versão mais recente de cada fonte citada: a fonte não precisa estar marcada como final.
- Aprovar não trava nada. Registra quando cada critério foi aprovado: o vermelho primeiro conta a partir dessa data.

### Critérios como roteiro

Cada critério é escrito como um roteiro: o que a pessoa ou o sistema faz, o que deve aparecer e onde aparece: numa tela, numa regra ou nos dados. O lugar diz o teste: uma tela se prova com um teste no navegador, uma regra com um teste unitário, dados com um teste de integração (`tests.by_check` no `lastro.yml` muda essa correspondência).

```yaml
acceptance:
  - id: AC-1
    does: "Emitir a fatura de um plano anual com 60 licenças"
    shows: "A linha 'Desconto por volume 8%' de R$ 960,00 e total de R$ 11.040,00"
    checks: screen
```

O `text` continua valendo para os critérios escritos antes. Sem `does` e `shows` o critério ainda não é roteiro, e a etapa de critérios da entrega diz isso. `lastro req work REQ-K7Q2M` diz, para cada critério sem teste, qual teste escrever, em que pasta e com que nome.

Para o teste de um critério rodar qualquer que seja o tipo do requisito, os comandos de teste ficam no `global_flow` e nomeiam seus testes (`{files}`, `{names}`) com o `level` deles: para cada requisito um comando roda só os testes que ele tem naquele nível, e é pulado quando não tem nenhum. Um comportamento que aparece numa tela tem o teste de navegador rodado, e uma regra não custa navegador.

### Mudar um requisito: revisões

Mudar um requisito aprovado é uma revisão: a mudança fica guardada com o motivo e o trabalho continua, sem nova aprovação. `lastro req update REQ-K7Q2M <patch> --reason "…"` (ou `lastro_update_requirement` com `reason`) grava a revisão N+1 com os campos que mudaram e como eram. Um requisito aprovado ou em construção fica onde está; um verificado volta para construção, porque a evidência dele não cobre mais a spec nova.

### Travas, na entrega

Critérios e testes só travam quando a entrega deles tem o merge. A partir daí o gate segura um critério ou um teste que mudou, e um teste entregue fica selado nas próprias linhas: o agente acrescenta testes, não reescreve esses. Mudar um requisito entregue destrava com o motivo (`lastro unlock REQ-K7Q2M --reason "…"`): uma revisão, e o requisito volta para construção.

### `building` → `verified` (o gate)

O gate de um requisito passa quando, **no commit atual**:

1. Cada critério de aceite tem pelo menos um teste ligado, e todos os testes ligados passaram numa execução feita pelo Lastro.
2. Cada etapa do fluxo de QA do tipo passou, em cada condição que a etapa exige.
3. Os comandos globais do projeto passaram (typecheck, lint, testes unitários), conforme o `lastro.yml`.
4. Nenhum critério ou teste travado na entrega mudou desde o merge.
5. Os testes de regressão de incidentes ligados ao requisito passaram.
6. As invariantes com testes que tocam os mesmos arquivos passaram.
7. Nenhuma decisão ligada está `overturned`.

A evidência vale para a árvore dos arquivos em `touches`. Se qualquer um deles mudar depois, o requisito volta a `building` com o motivo "evidência vencida".

### Testes no ambiente de dev

O gate julga testes que rodam no ambiente de dev: a máquina do desenvolvedor ou o CI. Um critério cujo número só vale em outro ambiente (carga de produção, dados de homologação, aparelho real) é testado no dev na escala que o dev aguenta, provando o mecanismo: mil requisições em vez de um milhão, a mesma consulta numa tabela menor. A conferência completa em homologação ou produção é do desenvolvedor, com a experiência dele. O agente anota essa conferência no critério, em uma linha:

```bash
lastro req elsewhere REQ-K7Q2M AC-2 "homologação: disparo de 10 minutos, p95 abaixo de 50 ms"
```

Ela vai na chave `elsewhere:` do critério no YAML e aparece no painel. Não trava nada e não muda a trava do critério.

O Lastro sugere os testes de forma enxuta: `lastro req work REQ-K7Q2M` lista, uma linha por critério sem teste, o nível, a pasta e o nome com a marca `REQ-K7Q2M AC-1`, que liga o teste sozinho na primeira execução.

O trabalho é a aplicação: o que segura um requisito é um teste que passa por critério. Vermelho primeiro, a cobertura dos arquivos tocados, os números de quem pediu e os níveis de teste de cada tipo são sugestões, listadas para o agente e para o dev, a menos que o `lastro.yml` ligue `tests.strict`; aí eles travam o gate. O hook de parada só segura o agente pelo requisito em que ele está trabalhando.

Um verify em lote que deixa requisitos vermelhos verifica de novo, um por vez, os que falharam: testes que dividem dados (um banco de dev) podem falhar juntos e passar sozinhos, e o agente não perde tempo caçando essa falha. O verify mostra cada teste que falhou com a mensagem, e `lastro run <id>` (ou `lastro run latest`) mostra as falhas de qualquer execução guardada.

Um verify precisa ser rápido, senão o processo perde o sentido, então ele roda o mínimo que prova os requisitos pedidos:

- **O que mudou, em bloco.** Enquanto escreve, o agente roda os testes direto. Quando fecha um pedaço de trabalho, um `lastro verify` sem código prova o bloco do que mudou: cada requisito em andamento ou verificado cujo código, testes ou fluxo mudaram desde a última vez que rodou, inclusive os verificados que um arquivo compartilhado puxa. Nada mudou, nada roda. Quando um bloco passa de 30 requisitos, o verify diz quais arquivos compartilhados puxaram a maior parte. `--all` roda todos, antes de uma entrega.
- **Só os testes deles.** Cada comando de teste recebe os testes dos requisitos (`{files}`, `{names}`, `{dirs}`); um comando de teste que não recebe nenhum roda a suíte inteira, e o verify avisa. Um comando que recebe só pastas roda todos os testes delas, e o verify avisa também.
- **Sem os lentos.** Um teste cuja última passagem levou `tests.slow_seconds` ou mais (30 por padrão: testes de carga e de resistência) fica de fora e é registrado como pulado, então a última passagem dele continua valendo. `lastro verify --slow`, `slow: true` no lastro_verify e o CI rodam esses testes.
- **Não repete o que não mudou.** Um requisito verificado cujo código, arquivos de teste, testes e fluxo são os mesmos de quando passou pela última vez nesta máquina não roda de novo (`--force` roda). Passar de novo com código mudado renova a evidência, e o próximo gate não a chama de vencida.
- **Cobertura só quando vale.** Os comandos recebem `LASTRO_COVERAGE=1` com `tests.strict`, no CI ou com `--coverage`, e `0` nos outros casos; com `0` eles não instrumentam o código, e a etapa de qualidade deixa a cobertura de fora.
- **Uma execução por vez.** Chamadas de lastro_verify de um agente e dos subagentes dele que chegam juntas, ou enquanto uma roda, vão numa execução só: cada etapa uma vez para todos os requisitos delas.

Um verify roda só os testes dos seus requisitos. A cobertura dos arquivos tocados conta o que as execuções anteriores na mesma máquina mediram em cada arquivo cujo conteúdo não mudou desde então: um arquivo dividido com outros requisitos mantém o que os testes deles rodaram nele, e ninguém precisa rodar a suíte inteira para mantê-lo coberto. Um arquivo que mudou é medido de novo. A memória é local (`.lastro/.out/coverage-memory.json`); o CI, num checkout limpo, mede tudo de novo.

### Rápido enquanto constrói

Enquanto constrói, o typecheck e o lint rodam só nos arquivos que o agente tocou; a rodada completa é a da revisão. Um comando diz quais arquivos confere (`match`, globs) e recebe os tocados em `{touched}`; um comando marcado `when: review` espera a revisão. `lastro verify --review DLV-…` roda tudo uma vez: todos os testes dos requisitos da entrega, os lentos e a cobertura.

Um gate vermelho avisa enquanto constrói e segura só a revisão, o merge e um push na branch principal. O hook de fim de resposta diz o que ainda está vermelho e deixa o agente seguir (`gate.block_agent_stop: true` segura, como antes); o hook de pre-push segura só um push para uma branch de `gate.merge_branches`.

### O que o agente não precisa contornar

- Um teste com o nome do critério se liga sozinho e roda pelo nome, sem lista para manter: `… (REQ-K7Q2M AC-1)` no nome de um teste o liga no primeiro verify, e o verify o roda por esse nome.
- O `lastro export` mantém um lastro.yml alterado no repositório, e avisa; `lastro export --config` grava o do servidor.
- Com o servidor fora do ar, a CLI continua trabalhando com o último plano e guarda as execuções para mandar depois. Um servidor local volta a subir sozinho (`lastro autostart "<comando>"`); `lastro sync` manda o que ficou guardado.

### `verified` → `previewed`

- Só para os tipos cujo fluxo tem a etapa `preview` (por padrão, `visual`).
- O Lastro gera o artefato (print das telas e condições exigidas) e quem recebeu a aprovação registra quem aprovou e onde (o agente, quando a aprovação veio na conversa): `lastro check REQ-K7Q2M preview --pass --by client --ref "whatsapp @msg:3EB0..."`.

### `delivered` → `accepted`

- Aceite explícito, com referência.
- Ou aceite tácito depois de N dias sem incidente, se o projeto configurar (`acceptance.tacit_after_days`).

## Fluxos de QA configuráveis

O fluxo de QA de cada tipo de requisito fica no `lastro.yml`. Ele pode ser editado à mão, pela CLI (`lastro flow ...`) ou pelo painel.

```yaml
version: 1
project: "my-app"
language: pt-BR

approval:
  spec: [dev]              # papéis que aprovam a spec: dev, client ou os dois

commands:                  # comandos do próprio projeto; o Lastro executa e lê o resultado
  typecheck: { run: "npm run typecheck" }
  lint:      { run: "npx eslint . -f @microsoft/eslint-formatter-sarif -o .lastro/.out/eslint.sarif", report: { sarif: ".lastro/.out/eslint.sarif" } }
  unit:      { run: "npx vitest run --reporter=junit --outputFile=.lastro/.out/unit.xml", report: { junit: ".lastro/.out/unit.xml" } }
  e2e:       { run: "npx playwright test --reporter=junit", env: { PLAYWRIGHT_JUNIT_OUTPUT_NAME: ".lastro/.out/e2e.xml" }, report: { junit: ".lastro/.out/e2e.xml" } }

conditions:                # condições de uso reais, reaproveitadas pelos fluxos
  member-profile:       { env: { E2E_PROFILE: "member" }, note: "usuário comum, sem papel de gestão" }
  multi-tenant:         { env: { E2E_PROFILE: "member-2-tenants" }, note: "pessoa com acesso a duas contas" }
  real-volume:          { setup: "npm run db:seed:volume", note: "base anonimizada no tamanho da produção" }
  dark-theme:           { env: { E2E_THEME: "dark" } }
  zoom-125:             { env: { E2E_ZOOM: "1.25" } }
  empty-tenant:         { setup: "npm run db:seed:empty-tenant", note: "conta nova, sem nada configurado" }

types:
  calculation:
    required: [data_source, period, examples, reach, when_missing]
    flow:
      - typecheck
      - unit
      - { check: examples, note: "cada exemplo numérico vira teste e passa" }
      - { check: source_reconciliation, manual: true, by: dev, note: "um caso real conferido contra a fonte original (planilha, BI, documento)" }
  permission:
    required: [who, reach]
    flow:
      - unit
      - { run: e2e, conditions: [member-profile, multi-tenant] }
  visual:
    required: [where, visual_ref, who]
    flow:
      - typecheck
      - { run: e2e, conditions: [dark-theme, zoom-125] }
      - { check: design_contract }
      - { check: preview, manual: true, by: client }
  import:
    required: [data_source, examples, when_missing]
    flow:
      - unit
      - { run: e2e, conditions: [real-volume, empty-tenant] }
  behavior:
    required: [where, who]
    flow: [typecheck, unit, e2e]

global_flow: [typecheck, lint]   # roda no gate de qualquer requisito

gate:
  block_agent_stop: false        # true: o hook de fim de resposta segura o agente com o gate vermelho
  merge_branches: [main, master] # um push nestas precisa do gate verde
  stale_on_change: true          # evidência vence quando um arquivo tocado muda
  ci: required                   # o check do CI é obrigatório na branch principal

acceptance:
  tacit_after_days: null
```

### Tipos de etapa

| Etapa | O que faz |
|---|---|
| `<comando>` | Roda um comando de `commands`. Passa com código de saída 0 e, se houver relatório JUnit ou SARIF, sem falha nos testes ligados ou sem erro acima do limite |
| `{ run: <comando>, conditions: [...] }` | Roda o comando uma vez por condição, com o `env` e o `setup` dela. A evidência fica separada por condição |
| `{ check: examples }` | Confere que cada item de `examples` tem um teste ligado e que ele passou |
| `{ check: design_contract }` | Procura no diff o que o `design.yml` proíbe (classes, cores, componentes fora da lista). Regras simples, sem LLM |
| `{ check: <nome>, manual: true, by: <papel> }` | Conferência fora da execução automática (um caso real contra a fonte original), assinada com `lastro check` e uma referência: pelo agente depois de conferir, ou por uma pessoa |
| `{ check: preview, manual: true, by: client }` | Gera os prints da etapa e espera a aprovação registrada |

### Comandos da CLI para os fluxos

```bash
lastro flow list
lastro flow show calculation
lastro flow add-stage visual --check preview --manual --by client
lastro condition add zoom-150 --env E2E_ZOOM=1.5
```

## Entregas

Uma entrega acompanha um trabalho pedido pelas suas etapas: escopo, critérios, plano em ondas, construção, teste local, revisão, merge e produção. Quem trabalha nela vê onde está e o que ainda falta; o agente avança (`lastro dlv`, as ferramentas `lastro_delivery_*`) e o painel acompanha ao vivo.

### Etapas e voltas

| Etapa | Pronta quando | Quando |
|---|---|---|
| Escopo | As cinco perguntas têm resposta: o problema, o que entra e o que fica de fora, as regras, como vamos saber que funciona, o tamanho | Uma vez |
| Critérios | A entrega tem requisitos, cada um aprovado, cada critério um roteiro | Uma vez |
| Plano em ondas | Todo requisito está numa onda; a onda 1 é construída primeiro | A cada volta |
| Construção | Todo requisito está verificado | A cada volta |
| Teste local | Todo passo do roteiro passou no build local | A cada volta |
| Revisão | A rodada de revisão (`lastro verify --review DLV-…`) passa em todo requisito, e a revisão aprova | A cada volta |
| Merge | Continua verificado e aprovado; com um pull request, também no commit revisado, sem conflito, CI verde ou sem CI, e o OK de uma pessoa para aquele head. Avançar entrega os requisitos e trava os critérios com os testes deles | A cada volta |
| Produção | Todo passo do roteiro passou em produção | A cada volta |

Um passo que falha ou uma revisão que pede mudanças abre a próxima volta, a partir do plano: os requisitos envolvidos voltam para construção e o número da volta sobe. `lastro dlv back DLV-… --reason "…"` volta à mão; a partir da construção, isso também é uma volta nova. Quando todo passo passa em produção, a entrega está concluída.

O roteiro de teste são os critérios dos requisitos da entrega, em ordem: para cada um, o que fazer e o que deve aparecer. Uma pessoa segue o roteiro e marca cada passo (`lastro dlv check DLV-… REQ-… AC-1 --pass`, ou `--fail --note "…"`); o agente faz o mesmo quando um teste automatizado conferiu (`--via`).

### Críticos

Um crítico é um agente com contexto limpo, ou uma pessoa, que lê uma etapa e diz o que achou: ainda lendo, ok, ou mudanças com o que mudar (`lastro dlv critic DLV-… <crítico> --ok`, a ferramenta `lastro_delivery_critique`). Cada crítico que leu uma etapa segura a etapa até o último parecer dele ser ok. A linha mostra quantos críticos disseram ok em cada etapa, e a página da entrega lista os críticos com as notas; um que pediu mudanças e depois disse ok aparece como "voltou · ok".

### O pull request e o OK para o merge

O agente registra o pull request da volta (`lastro dlv pr DLV-… <url> --head <sha>`, a ferramenta `lastro_delivery_pull_request`): o número, o head, se entra sem conflito, o CI e como desfazer, de novo sempre que algo disso mudar. Com um pull request, o merge também pede que o head seja o commit que a revisão leu, sem conflito, CI nem vermelho nem rodando, e o OK de uma pessoa para aquele head. O OK é dado no painel, nunca por um agente, e vale só para aquele SHA: um commit novo no pull request pede um OK novo.

O cartão do merge mostra PODE MERGEAR quando todas as condições valem, o pull request com o head e o commit revisado, as condições uma a uma, o comando que faz o merge naquele head (`gh pr merge … --match-head-commit <sha>`), o que registra o merge, e como desfazer.

### A conferência em produção, ao vivo

O agente começa a conferência automatizada em produção (`lastro dlv prod start DLV-… --account <conta de teste>`, a ferramenta `lastro_delivery_production`), registra cada passo enquanto o teste roda (`lastro dlv check … --via <teste>`) e termina. A página da entrega mostra onde roda, com ENTRAR, a conta de teste, o commit, cada passo automatizado que passou, falhou, está rodando ou pendente, quanto falta pelo tempo que esses testes levaram da última vez, e os passos que uma pessoa faz à mão.

```yaml
app:
  local_url: http://localhost:5173          # ABRIR, no roteiro de teste, abre a tela do requisito aqui
  production_url: https://app.example.com   # onde roda a conferência em produção, se o agente não disser outro
```

Um caminho no `where` do requisito ("Faturas (/invoices)") abre aquela página; sem ele, ABRIR abre a página inicial do app.

## Pacotes e o relatório item a item

Um pacote fecha quando todos os itens estão em `verified` ou além, ou em `dropped` com motivo. O relatório do pacote (`lastro report PKG-2R8XW`) traz, para cada item, na ordem e na numeração de quem pediu:

| Coluna | Conteúdo |
|---|---|
| Pedido | O texto literal da fonte, com a âncora |
| Situação | Estado atual, em linguagem de cliente |
| O que foi feito | O `statement` e o resumo das mudanças |
| Decidimos | As decisões com `show_to_client: true`, como afirmação |
| Onde ver | O campo `where` |
| Evidência | Link para os prints e os resultados da entrega |

Perguntas ainda abertas não aparecem como item feito com ressalva: o item continua fora do relatório de entregues e entra na lista de "aguardando resposta".
