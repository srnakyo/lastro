# Política de segurança

[English](../../SECURITY.md) · **Português**

## Versões com suporte

O Lastro é novo e anda rápido: as correções entram só na versão mais recente. A CLI, o servidor e o plugin têm uma versão só, então atualize os três juntos.

| Versão | Com suporte |
|---|---|
| O minor mais recente (veja as [Releases](https://github.com/srnakyo/lastro/releases)) | Sim |
| As anteriores | Não: atualize para a mais recente |

## Relatando uma vulnerabilidade

Relate em particular pelo [relato privado de vulnerabilidades do GitHub](https://github.com/srnakyo/lastro/security/advisories/new). Não abra issue, pull request ou discussão pública sobre ela.

Diga o que um atacante consegue fazer, a versão e os passos para reproduzir. Uma prova de conceito ajuda, mas não teste contra servidores que não são seus.

O que acontece depois:

- você recebe resposta em poucos dias, dizendo se conseguimos reproduzir;
- corrigimos numa nova versão e damos o crédito no aviso, a menos que você prefira o contrário;
- o aviso é publicado quando a correção sai, com um CVE quando couber.

## O que está no escopo

- O servidor: painel, API REST (`/api/v1`), endpoint MCP (`/api/mcp`), login, tokens e o isolamento entre workspaces.
- A CLI `lastro`, as credenciais que ela guarda (`~/.config/lastro/credentials.json`) e os hooks que ela roda num agente.
- As imagens publicadas (`ghcr.io/srnakyo/lastro`, `ghcr.io/srnakyo/lastro-migrate`) e o pacote do npm (`@nakyo/lastro`).

Um jeito de um agente passar pelo gate (mudar um critério ou teste travado sem ficar registrado, ou passar com uma evidência que o Lastro não produziu) também é um problema de segurança: relate do mesmo jeito.

## Como as versões são protegidas

- O pacote do npm é publicado pelo GitHub Actions com proveniência, e as imagens levam o SBOM e os atestados de proveniência delas.
- O Dependabot avisa, com um pull request que corrige, assim que um alerta de segurança atinge uma dependência, e o `bun audit` não pode acusar nada para uma mudança entrar. As atualizações de versão são feitas na `main`.
- O código é analisado pelo CodeQL, e as práticas do repositório pelo OpenSSF Scorecard.
