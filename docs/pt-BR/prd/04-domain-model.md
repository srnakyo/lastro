# 4. Modelo de dados, formato dos arquivos e armazenamento

## Onde tudo fica

- **O Postgres do servidor do Lastro é a verdade.** Ele guarda todos os projetos de um workspace: a spec, as execuções, a evidência, o histórico de estados, as sessões dos agentes e a auditoria. O painel, o servidor MCP e a CLI escrevem pela API do servidor. A CLI nunca fala com o banco. Ver [Armazenamento](#armazenamento).
- **O repositório recebe a exportação.** `lastro export` grava em `.lastro/` um retrato determinístico da spec do projeto, em YAML e Markdown, revisado no mesmo PR que o código. Os exemplos em YAML deste capítulo são esse formato.
- **A exportação também volta.** `lastro import` carrega um retrato `.lastro/` no servidor, e o CI pode rodar um gate offline com os critérios travados do retrato e as execuções feitas ali mesmo.

```
.lastro/                retrato do projeto, gravado pelo `lastro export`
  lastro.yml            configuração: tipos, campos obrigatórios, fluxos de QA, condições, gate
  glossary.yml          termos do domínio e invariantes
  design.yml            contrato de layout
  sources/              uma fonte por arquivo (metadados + texto extraído com âncoras)
  requirements/         um requisito por arquivo, com os critérios e o hash da trava
  decisions/            suposições e decisões
  questions/            perguntas em aberto e respondidas
  incidents/            reclamações e defeitos depois da entrega
  packages/             rodadas de entrega (ex.: "Correções v.4")
  .out/                 saídas temporárias dos comandos (fora do git)
```

- O `lastro.yml` tem `version: 1` no topo, e todo arquivo de `.lastro/` é validado por um JSON Schema publicado, para os editores avisarem erro de digitação.
- O mesmo contrato (zod, em `packages/shared`) valida a API, a CLI, o MCP e a exportação.
- Os binários das fontes e os artefatos ficam no armazenamento do servidor, nunca na exportação por padrão.

## IDs

- Formato `<PREFIXO>-<5 caracteres base32>`, por exemplo `REQ-K7Q2M`, `DEC-3F9TA`. Aleatório para não colidir quando dois branches criam itens ao mesmo tempo.
- A numeração do cliente ("item 14 do documento") não vira ID: fica na âncora da fonte e aparece no relatório.
- No banco, a chave primária de toda tabela é um `uuid(7)`. O ID curto é a chave pública, única dentro do projeto.
- Prefixos: `SRC` fonte, `REQ` requisito, `AC` critério (local ao requisito), `DEC` decisão, `Q` pergunta, `INC` incidente, `PKG` pacote, `ART` artefato, `INV` invariante.

## Entidades

```mermaid
erDiagram
  SOURCE ||--o{ REQUIREMENT : "citada por"
  SOURCE ||--o| SOURCE : "substitui"
  PACKAGE ||--o{ REQUIREMENT : agrupa
  REQUIREMENT ||--o{ ACCEPTANCE : tem
  ACCEPTANCE }o--o{ TEST : "verificado por"
  RUN ||--o{ RESULT : "contém"
  TEST ||--o{ RESULT : "tem"
  RUN ||--o{ EVIDENCE : "gera"
  REQUIREMENT ||--o{ DECISION : "sobre"
  REQUIREMENT ||--o{ QUESTION : "sobre"
  REQUIREMENT ||--o{ EVIDENCE : "liberado por"
  INCIDENT }o--|| REQUIREMENT : reabre
  INCIDENT ||--o| TEST : "gera regressão"
  GLOSSARY ||--o{ INVARIANT : contém
  REQUIREMENT ||--o{ REVISION : "mudado por"
  DELIVERY ||--o{ REQUIREMENT : "constrói, em ondas"
  DELIVERY ||--o{ CHECK : "passos do roteiro conferidos"
  DELIVERY ||--o{ DELIVERY_EVENT : "avanços e voltas"
```

### Fonte (`sources/SRC-xxxxx.yml`)

Tudo o que chega de quem pede: documento, conversa, áudio, vídeo, print, reunião.

```yaml
id: SRC-8M2KD
kind: docx            # docx | pdf | chat | audio | video | image | meeting | text
title: "Correções v.4.docx"
from: client          # client | dev | team
received_at: 2026-11-14T15:17:00-03:00
hash: sha256:9f1c...  # do arquivo original, guardado no servidor
version: 2
supersedes: SRC-4TQ7B # versão anterior com o mesmo nome
final: true           # marca a versão que quem pediu deu como fechada; a versão mais recente vale de qualquer jeito
extracted: SRC-8M2KD.md   # texto extraído com âncoras, ao lado deste arquivo
machine_transcript: false # true para áudio e vídeo transcritos: a citação pede confirmação
```

Para uma fonte que já está no repositório (um PRD, uma spec em Markdown), `path` aponta para o arquivo ou a pasta no lugar de `extracted`, e as âncoras usam o arquivo e o título da seção.

No servidor, cada versão da fonte é quebrada em trechos (`Passage`), um por parágrafo ou bloco, cada um com a sua âncora. Na exportação, o texto extraído (`SRC-8M2KD.md`) marca as âncoras assim:

```markdown
<!-- @p3 -->
10. Faturas: o desconto por volume tem que sair na fatura, inclusive no plano anual. Hoje só aparece no mensal.
<!-- @p3/img2 -->
![](SRC-8M2KD/img2.png)
```

Âncoras por tipo:

| Tipo | Âncora |
|---|---|
| docx | parágrafo e imagem na ordem do documento (`@p3`, `@p3/img2`) |
| pdf | página e bloco (`@pg12/b4`) |
| chat | id da mensagem (`@msg:3A5B...`), com autor e horário |
| audio, video | minuto e segundo (`@t00:34`); no vídeo também o quadro extraído |
| image | a imagem inteira (`@img`) |
| text (arquivo do próprio repositório) | arquivo, título da seção e parágrafo (`@05-lifecycle-and-gates.md#estados-de-um-requisito/p2`) |

Uma citação pode apontar só para a seção (`@arquivo#slug`). Nesse caso, ela é conferida contra todos os parágrafos dentro da seção. A `Citation` guarda se a citação foi encontrada, em qual trecho e, para uma transcrição, se ela foi conferida com a gravação (pelo agente ou por uma pessoa).

### Requisito (`requirements/REQ-xxxxx.yml`)

A unidade de trabalho. Atômico: um comportamento verificável.

```yaml
id: REQ-K7Q2M
title: "Desconto por volume aparece na fatura do plano anual"
type: calculation     # tipos definidos no lastro.yml
status: specified     # ver o ciclo de vida
package: PKG-2R8XW
sources:
  - ref: SRC-8M2KD
    anchor: "@p3"
    label: "item 10"   # numeração de quem pediu
    quote: "o desconto por volume tem que sair na fatura, inclusive no plano anual"
statement: >
  A fatura mostra uma linha "Desconto por volume" com o percentual e o valor
  descontado, em planos mensais e anuais, sempre que a conta passar da faixa mínima.
where: "Financeiro › Faturas › detalhe da fatura (tela e PDF)"
who:
  sees: [owner, billing_admin]
  uses: [billing_admin]
  scope: account       # escopo de dados: own | team | account | all
data_source: "tabela de faixas de desconto vigente na data de emissão"
period: "ciclo de cobrança da fatura"
reach:
  modules: [invoices, invoice_pdf, billing_email]
  tenants: all         # all | lista
visual_ref: [ART-5HQ2C]
when_missing: "sem faixa atingida, a linha não aparece; nunca mostra desconto zero"
examples:
  - given: "plano anual de R$ 12.000, 60 licenças, faixa de 50+ licenças = 8%"
    expect: "linha 'Desconto por volume 8%' de R$ 960,00 e total de R$ 11.040,00"
acceptance:
  - id: AC-1
    text: "Plano anual de R$ 12.000 com 60 licenças → 'Desconto por volume 8%' de R$ 960,00, total R$ 11.040,00"   # vira "does → shows" quando fica de fora
    does: "Emitir a fatura de um plano anual de R$ 12.000 com 60 licenças (faixa de 8% a partir de 50)"
    shows: "A tela e o PDF mostram 'Desconto por volume 8%' de R$ 960,00 e total de R$ 11.040,00"
    checks: screen     # screen | rule | data: diz o teste (navegador, unitário, integração)
    tests: ["unit/billing/volume-discount.test.ts::annual plan 60 seats",
            "e2e/invoices/detail.spec.ts::discount line"]
    approved_at: 2026-11-27T10:00:00Z   # o vermelho primeiro conta a partir daqui
    locked: sha256:41aa...   # preenchido no merge da entrega
    elsewhere: "homologação: a mesma fatura com a tabela de preços real"   # opcional: a conferência do dev fora do dev; não trava nada
decisions: [DEC-3F9TA]
questions: []
depends_on: []
touches: []            # arquivos alterados, preenchido pelo Lastro a partir do git
```

Campos que todo requisito tem: `id`, `title`, `type`, `status`, `sources` (com `quote`), `statement`, `acceptance`.

Os demais campos são **obrigatórios por tipo**, conforme o `lastro.yml`. Exemplos de partida:

| Tipo | Obrigatórios além do básico |
|---|---|
| `visual` | `where`, `visual_ref`, `who` |
| `calculation` | `data_source`, `period`, `examples`, `reach`, `when_missing` |
| `permission` | `who`, `reach` |
| `import` | `data_source`, `examples`, `when_missing` |
| `integration` | `data_source`, `when_missing` |
| `behavior` | `where`, `who` |

### Critério de aceite (dentro do requisito)

- Escrito como roteiro: `does` (o que a pessoa ou o sistema faz), `shows` (o que deve aparecer) e `checks` (onde aparece: `screen`, `rule` ou `data`), que diz o teste a escrever. Os critérios escritos antes mantêm o `text`, no formato **Dado / quando / então** ou no de quem pediu.
- Usa os exemplos e números de quem pediu sempre que existirem.
- Aponta para um ou mais testes (`tests`) ou para uma etapa manual do fluxo.
- Aprovar grava `approved_at` e não trava nada: uma mudança depois da aprovação é uma revisão com o motivo. O merge da entrega grava o hash do critério e dos testes dele; a partir daí, mudar exige `lastro unlock` com o motivo, uma revisão registrada na auditoria (ver [Como obrigar o agente a seguir](06-enforcement.md)).
- Os testes rodam no ambiente de dev. O que só homologação ou produção conferem vai em `elsewhere`, uma linha para o desenvolvedor (ver [Testes no ambiente de dev](05-lifecycle-and-gates.md#testes-no-ambiente-de-dev)).

### Decisão (`decisions/DEC-xxxxx.yml`)

```yaml
id: DEC-3F9TA
about: [REQ-K7Q2M]
kind: assumption       # assumption | decision | client_answer
text: "O pedido não diz se o desconto aparece no e-mail de cobrança. Adotado: aparece, igual à tela e ao PDF."
reason: "O e-mail repete o resumo da fatura; um total diferente do PDF geraria dúvida no cliente final."
decided_by: agent      # agent | dev | client
status: proposed       # proposed | confirmed | overturned
show_to_client: true   # aparece no relatório como "decidimos"
source: null           # para client_answer: a mensagem ou documento com a resposta
```

- Suposição do agente nasce `proposed` e não trava o item.
- O agente ou o desenvolvedor confirma ou derruba, e o desenvolvedor revisa no painel as do agente. Derrubada reabre o requisito.
- No relatório do cliente, a decisão aparece como afirmação: "Decidimos mostrar o desconto também no e-mail de cobrança, porque o pedido não dizia e o e-mail repete a fatura".

### Pergunta (`questions/Q-xxxxx.yml`)

```yaml
id: Q-7WD2P
about: [REQ-K7Q2M]
text: "Se a conta cai abaixo da faixa no meio do ciclo, o desconto vale até o fim do ciclo ou é recalculado?"
blocks: true           # trava o requisito antes de 'approved'
asked_to: client
asked_via: "whatsapp"
asked_at: 2026-11-16T10:02:00-03:00
answer: null
answer_source: null    # ex.: SRC-9Q3LM @msg:3EB0...
```

- Pergunta com `blocks: true` trava só o requisito dela, não o pacote.
- Pergunta é para o que fugiu do escopo ou é ambíguo: o único ponto que espera o desenvolvedor. Ele responde na conversa, e o agente registra com `lastro answer`.
- Respondida, a resposta vira uma decisão `client_answer` com a fonte.

### Incidente (`incidents/INC-xxxxx.yml`)

Toda reclamação depois da entrega.

```yaml
id: INC-2B8KV
reported: "Por que o desconto não saiu no PDF da fatura anual?"
source: { ref: SRC-6TT9A, anchor: "@msg:3A9F..." }
triage: bug            # bug | config | missing_data | usage | improvement | not_a_defect
cause: spec_gap        # spec_gap | implementation | regression | client_change | environment
requirement: REQ-K7Q2M
regression_test: "e2e/invoices/pdf.spec.ts::discount on annual plan"
billing: fix           # fix | courtesy | quote
```

- `triage` responde se é defeito de verdade.
- `cause` responde "erramos ou o escopo estava incompleto?".
- `billing` responde se é correção, cortesia ou vai para orçamento.
- Incidente com `triage: bug` exige `regression_test` antes de o requisito voltar a `verified`.

### Pacote (`packages/PKG-xxxxx.yml`)

Uma rodada de entrega: um documento de correções, um lote de mensagens, uma versão.

```yaml
id: PKG-2R8XW
title: "Correções v.4"
sources: [SRC-8M2KD]
opened_at: 2026-11-14
closed_at: null
report: true           # gera relatório item a item para o cliente
```

### Glossário e invariantes (`glossary.yml`)

```yaml
terms:
  - term: "Gerente"
    means: "o papel Manager do sistema"
    note: "quem pede fala 'gerente'; no código e no banco o papel se chama manager"
  - term: "cliente ativo"
    means: "conta com pagamento confirmado nos últimos 30 dias"
invariants:
  - id: INV-1
    text: "Todo cadastro de pessoa com acesso cria uma conta de login real."
    tests: ["e2e/users/real-account.spec.ts"]
  - id: INV-2
    text: "Regra de negócio e permissão são calculadas na API; o front só exibe."
```

Invariante com `tests` entra no gate de todo requisito que toca os mesmos arquivos.

### Contrato de layout (`design.yml`)

```yaml
components:
  modal: "app-modal"
  tabs: "app-tabs"
  kpi: "app-kpi"
  filter_bar: "app-filter-bar"
forbidden:
  - "janela, cartão ou cor fora destes componentes"
  - "dois estilos de filtro na mesma aplicação"
palette:
  primary: "#1F6FEB"
  accent: "#F59E0B"
reference_screens: [ART-1KQ8D, ART-7PM3X]
```

O contrato vai para o contexto do agente, gera a seção de layout do `REVIEW.md` e pode ser conferido por um check do fluxo `visual`.

### Teste (catálogo, no banco)

O Lastro monta o catálogo a partir dos relatórios JUnit de cada execução. Não existe arquivo de teste dentro de `.lastro/`: o teste é o do próprio projeto.

| Campo | Conteúdo |
|---|---|
| `id` | `arquivo::nome do teste`, como aparece no JUnit |
| `criteria` | Os critérios que apontam para ele em `acceptance[].tests` |
| `first_seen`, `last_seen` | Primeiro e último commit em que apareceu |
| `flaky` | Verdadeiro quando passou e falhou sem mudança nos arquivos que cobre |
| `orphan` | Verdadeiro quando nenhum critério aponta para ele |

### Execução (no banco)

Cada `lastro verify`, `lastro gate --ci` ou chamada de `lastro_verify` pelo agente é uma execução:

| Campo | Conteúdo |
|---|---|
| `id` | ID da execução |
| `trigger` | `dev`, `agent` ou `ci` |
| `commit`, `branch` | Onde rodou |
| `started_at`, `duration_ms` | Quando e quanto tempo |
| `stages` | Cada etapa, por condição, com comando, código de saída, saída resumida e artefatos |
| `results` | O resultado de cada teste do JUnit e de cada achado do SARIF |

### Evidência (no banco)

Cada execução feita pelo Lastro grava:

```json
{
  "requirement": "REQ-K7Q2M",
  "stage": "e2e",
  "condition": "member-profile",
  "commit": "8298399",
  "tree": "sha1 da árvore dos arquivos em 'touches'",
  "command": "npx playwright test e2e/invoices --reporter=junit",
  "exit_code": 0,
  "started_at": "2026-11-25T14:02:11Z",
  "duration_ms": 41210,
  "results": { "passed": 6, "failed": 0, "skipped": 0 },
  "artifacts": ["ART-9XQ1T"],
  "by": "lastro"
}
```

- O histórico completo fica no banco, ligado à execução, à etapa e à condição.
- O gate do servidor lê a evidência do banco. A exportação leva a spec; se ela leva também um resumo da última evidência de cada requisito é uma pergunta em aberto (ver [Arquitetura e roteiro](09-architecture-roadmap.md#perguntas-em-aberto)).
- Artefatos (prints, vídeos, saídas longas) ficam no armazenamento do servidor por hash: um diretório local, montado como volume do Docker, ou um bucket compatível com S3.

## Armazenamento

### Um banco, vários projetos

| | |
|---|---|
| Banco | Postgres 16 ou mais novo, com migrações versionadas |
| Projetos | Vários no mesmo servidor, separados por workspace e por projeto |
| Painel | A aplicação web do servidor, com login |
| CLI, MCP e CI | Falam com a API do servidor, com token. Nunca com o banco |
| Artefatos | Diretório local do servidor ou bucket compatível com S3 |
| Repositório | Recebe a exportação `.lastro/` e a devolve com `lastro import` |

Não existe modo local com outro banco. Quem trabalha sozinho sobe o mesmo servidor com Docker na própria máquina.

### O que fica onde

| Dado | Postgres | Repositório (`.lastro/`) |
|---|---|---|
| Spec: fontes (metadados e texto), requisitos, critérios, decisões, perguntas, incidentes, pacotes, glossário, contrato, configuração | **verdade** | exportação, revisada no PR |
| Execuções, resultados por teste, catálogo de testes, métricas e histórico de estados | **verdade** | não |
| Sessões e eventos dos agentes, auditoria | **verdade** | não |
| Artefatos (prints, vídeos, saídas longas) | metadados; o arquivo fica no diretório do servidor ou no S3 | não, por padrão |
| Documentação gerada | registro de cada geração | opcional, em `docs/lastro/` |
| Ações (aprovações, destraves, respostas), do agente ou de uma pessoa | gravadas pela API, com evento de auditoria que diz quem fez | entram no próximo `lastro export` |

A spec continua chegando ao PR porque a exportação é determinística: o mesmo estado gera sempre os mesmos arquivos. Quem revisa o código vê no mesmo diff o que mudou na spec.

### Configuração

No repositório, o `lastro.yml` só diz onde está o servidor e qual é o projeto:

```yaml
server:
  url_env: LASTRO_SERVER_URL       # nome da variável com o endereço do servidor
  token_env: LASTRO_TOKEN          # nome da variável com o token; o token nunca vai no lastro.yml
  project: "my-app"                # chave do projeto no servidor, gravada pelo `lastro link`
```

O servidor lê a URL do Postgres (`LASTRO_DATABASE_URL`) e o bucket de artefatos (`LASTRO_ARTIFACTS_BUCKET`) do próprio ambiente, definido no compose.

### Exportação e importação

- Todo comando da CLI e toda ferramenta do MCP grava no servidor na hora, pela API.
- `lastro export` grava o retrato do projeto em `.lastro/`, com chaves e itens em ordem fixa e sem data de geração dentro dos arquivos. Duas exportações do mesmo estado são idênticas.
- `lastro import` carrega um retrato no servidor e mostra antes o que vai mudar. Importar uma exportação e exportar de novo dá os mesmos arquivos.
- A importação passa pelos mesmos serviços do núcleo que o painel e a API. Uma ação que aparece no retrato (aprovação, destrave, aceite) é aplicada com qualquer token do projeto e fica registrada em nome desse token.
- O CI envia as execuções ao servidor com `LASTRO_TOKEN`, sem precisar da senha do banco. Sem servidor, o CI roda o gate offline: lê os critérios travados do `.lastro/` e executa as etapas ali mesmo.

### Tabelas principais

| Área | Modelos |
|---|---|
| Acesso | `Workspace`, `Membership`, as tabelas do login, `ApiToken` |
| Projeto | `Project` (chave, nome, repositório, idioma, configuração) |
| Fontes | `Source`, `SourceVersion`, `Passage` |
| Spec | `Package`, `Requirement`, `RequirementRevision`, `Citation`, `Criterion`, `CriterionTest`, `Decision`, `Question`, `Incident` |
| Entregas | `Delivery`, `DeliveryAnswer`, `DeliveryItem` (o requisito e a onda dele), `DeliveryCheck` (um passo do roteiro, por volta e etapa), `DeliveryEvent` |
| Qualidade | `GlossaryTerm`, `Invariant`, `DesignContract` |
| Execução | `Test`, `Run`, `RunStage`, `TestResult`, `Finding` (SARIF), `Artifact`, `Evidence` |
| Histórico | `StateEvent`, `AgentSession`, `AgentEvent`, `AuditEvent`, `DocBuild` |

- As migrações são versionadas e rodam no serviço `migrate` do compose antes do `web`.
- Toda tabela de projeto tem `projectId`, e todo serviço do núcleo recebe o projeto. Não existe consulta sem projeto.
- `Criterion` guarda quando foi aprovado e, depois de entregue, o hash da trava. `Citation` guarda se a citação foi encontrada e em qual `Passage`.
- `AuditEvent` é só de inclusão: um trigger no Postgres recusa alteração e exclusão.
- Os tokens de API e MCP ficam guardados como hash SHA-256, com um prefixo visível para reconhecer cada um.

## O que é sensível

Material de cliente costuma ter dado pessoal. Por padrão:

- o binário da fonte fica no armazenamento do servidor, fora do git;
- a exportação leva o texto extraído (configurável: `sources.commit: text | none | all`);
- a CLI só fala com o servidor configurado. O servidor só fala com o Postgres, o armazenamento de artefatos e as integrações que o workspace configurou;
- o Lastro não manda material para nenhum LLM. Quem faz isso é o agente, pelas regras dele.
