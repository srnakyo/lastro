# 6. Como obrigar o agente a seguir

Nenhuma ferramenta consegue garantir que um agente externo obedeça a um sistema que ele pode contornar. Por isso o Lastro trabalha em três níveis, e só o terceiro é garantia de verdade.

| Nível | Mecanismo | O que segura |
|---|---|---|
| 1. Orientação | Contexto injetado e instruções geradas | O agente sabe o que está em jogo e o que o gate vai cobrar |
| 2. Controle | Hooks do agente e servidor MCP | O agente não encerra com o gate vermelho, não edita teste travado nem a exportação `.lastro/` |
| 3. Bloqueio externo | Hook de git, check obrigatório no CI e proteção de branch | Nada chega à branch principal sem lastro, com ou sem agente |

## Nível 1: orientação

`lastro setup claude` (ou `codex`, `gemini`, `cursor`) gera e mantém uma seção marcada no `CLAUDE.md`, no `AGENTS.md` ou no `GEMINI.md`:

```markdown
<!-- lastro:start -->
Este projeto usa o Lastro. Antes de implementar, chame `lastro_context`.
- Escreva primeiro os testes dos critérios de um requisito; o primeiro `lastro verify` liga os testes, registra o vermelho, aprova e inicia o requisito.
- Não presuma em silêncio: registre com `lastro_record_decision`. Pergunte ao desenvolvedor (`lastro_ask`) só o que fugiu do escopo ou é ambíguo.
- Os testes rodam no ambiente de dev. Uma conferência que só homologação ou produção fazem vai no critério, com `lastro req elsewhere`.
- Quem verifica é o Lastro: rode `lastro_verify`. Não diga que terminou com o gate vermelho.
- Critérios e testes travados não se editam: acrescente testes, ou destrave com o seu motivo quando o próprio critério está errado.
<!-- lastro:end -->
```

O texto fica curto de propósito. O contexto de verdade vem pelo MCP e pelo hook de início de sessão.

## Nível 2: controle no Claude Code

O plugin do Claude Code traz os hooks, o servidor MCP e as skills juntos, e `lastro setup claude` escreve a seção do `CLAUDE.md` e diz como instalá-lo. Com `--without-plugin`, os hooks vão para o `.claude/settings.json` do projeto e o servidor MCP para o `.mcp.json`.

| Hook | O que o Lastro faz |
|---|---|
| **Início de sessão** (também depois de compactação e de `/clear`) | Injeta o pacote ativo, os requisitos a trabalhar, o glossário, as invariantes, o contrato de layout, as decisões recentes e um resumo curto de como trabalhar com o Lastro. Resolve o "esqueceu o que tinha sido combinado" |
| **Antes de ferramenta: Edit, Write e afins** | Nega a edição que muda as linhas de um teste selado ou de um critério travado, com a mensagem: "corrija o código, não o teste; acrescente testes novos em vez de mudar estes". Quando o próprio critério está errado, o agente roda `lastro unlock` com o motivo, e a auditoria registra |
| **Antes de ferramenta: Bash** | Deixa passar todo comando `lastro`: nenhum é reservado a uma pessoa. Opcional: nega `git push` para a branch principal com o gate vermelho |
| **Fim de resposta** | Roda `lastro gate --session`. Se há requisito em `building` com mudanças sem verificação, ou se o agente pediu `lastro_submit` e o gate está vermelho, bloqueia o fim e devolve o que falta. Não bloqueia enquanto um verify roda, quando o agente abriu uma pergunta para o desenvolvedor ou quando registrou uma pausa com motivo. Tem limite de bloqueios seguidos, para não prender o agente em laço |
| **Depois de ferramenta** (edições e comandos de shell) | Registra no histórico quais arquivos o agente mexeu, para preencher `touches` e detectar mudança fora do alcance declarado |
| **Prompt enviado** e **fim da sessão** | Dizem que o agente voltou a trabalhar, em qual máquina, e quando a sessão fechou: o painel mostra os projetos rodando agora a partir deles, com uma batida nas ferramentas no máximo a cada minuto |

Os arquivos mexidos vão para o requisito que aquele agente declarou (`lastro req work`, `lastro req start` ou `lastro_start`). Cada subagente tem o seu, então a edição de um subagente no front não cai no requisito de backend que outro agente começou. Um comando de shell conta só os arquivos que ele mudou e cita, não o que outro agente mudou na mesma pasta enquanto ele rodava. Quando nada diz de qual requisito é a mudança, ela não vai para nenhum.

### Por que o agente não consegue "dizer que passou"

- O gate só aceita evidência que o próprio Lastro gerou, rodando o comando e lendo o JUnit ou o SARIF.
- `lastro_verify` pelo MCP executa os comandos. O agente recebe o resultado, não escreve o resultado.
- No CI, o gate não confia em evidência guardada: roda todas as etapas automáticas de novo. A evidência do servidor serve para o painel, o relatório e o PR, não como prova final.
- Editar a exportação `.lastro/` à mão não libera nada: o gate confere o hash de cada critério travado, e o `lastro import` passa pelos mesmos serviços do núcleo, que registram quem aplicou cada mudança.

### Comandos humanos

Nenhuma ação do fluxo de trabalho é reservada a uma pessoa. Qualquer token do projeto, de agente ou de pessoa, pode:

- aprovar spec;
- confirmar, juntar ou derrubar decisão;
- destravar critério;
- tirar um item do escopo;
- registrar a resposta de uma pergunta;
- fazer a triagem de um incidente;
- marcar uma fonte como final;
- assinar etapa manual;
- registrar prévia;
- aceitar entrega;
- tirar um teste de um critério;
- afrouxar a configuração de QA.

Elas:

- são feitas pelo agente sozinho quando o trabalho pede, com o motivo dele, sem confirmação no terminal e sem modo para trocar (as opções antigas `--yes` e `--said` são aceitas e ignoradas);
- ficam na auditoria com quem fez, agente ou pessoa, e aparecem no painel para o desenvolvedor revisar depois;
- no gate offline do CI, que lê o `.lastro/`, contam como qualquer outra mudança da exportação: pelo que o commit traz.

Só a segurança da conta continua com quem está logado no navegador: criar e revogar tokens, gerenciar membros e autorizar um `lastro login`. Isso é credencial, não fluxo de trabalho.

O único ponto que espera o desenvolvedor é uma pergunta que trava (`lastro ask`), aberta quando algo fugiu do escopo ou é ambíguo, como uma decisão de produto. O desenvolvedor responde na conversa e o agente registra com `lastro answer`.

## Nível 3: bloqueio externo

- **Hook `pre-push` do git** (`lastro setup git`): roda `lastro gate --changed` e bloqueia o push quando um requisito tocado não está verificado.
- **Check no CI** (`lastro gate --ci`): roda todas as etapas automáticas de novo num ambiente limpo, confere os travamentos e publica o check "Lastro gate" com uma tabela por requisito. Com servidor, envia as execuções para ele; sem servidor, roda offline com os critérios travados do `.lastro/`. Marcado como obrigatório na proteção da branch principal, ele impede o merge.
- **Bloco no PR**: o CI escreve ou atualiza, na descrição do PR, um bloco marcado com os requisitos, as decisões e a evidência. Serve para quem revisa e para as integrações (ver [Integrações](08-integrations.md)).

## Outros agentes

`lastro setup codex`, `lastro setup gemini` e `lastro setup cursor` escrevem para cada agente as instruções, o servidor MCP, os hooks e os fluxos do Lastro, e rodar de novo atualiza só a parte do Lastro. Os hooks chamam `lastro hook <evento> --agent <agente>`, que traduz a entrada e as respostas de cada agente para as mesmas regras do Claude Code: a mesma trava de testes selados, os mesmos arquivos tocados e o mesmo gate no fim.

| Agente | Nível 1 | Nível 2 | Nível 3 |
|---|---|---|---|
| Claude Code | Plugin, ou `CLAUDE.md` + `.mcp.json` | Hooks completos | Git + CI |
| Codex CLI | `AGENTS.md` + MCP (`.codex/config.toml`) | Início, prompt, antes e depois de shell e de `apply_patch` (cada arquivo do patch conta como uma edição), fim de resposta, fim de sessão | Git + CI |
| Gemini CLI | `GEMINI.md` + MCP + comandos `/lastro:*` | Início, prompt, antes e depois de escrita, troca e shell, fim de resposta, fim de sessão | Git + CI |
| Cursor | `AGENTS.md` + MCP (`.cursor/mcp.json`) | Início, prompt, antes de escrita, remoção e shell, depois de cada edição e de shell, fim de resposta (com limite de voltas), fim de sessão | Git + CI |
| Qualquer outro | `AGENTS.md` | Nenhum | Git + CI |

O nível 3 vale para todos. Os níveis 1 e 2 reduzem o retrabalho; o nível 3 garante o resultado.
