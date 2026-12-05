# Contribuindo com o Lastro

[English](../../CONTRIBUTING.md) · **Português**

Obrigado por ajudar. O Lastro fecha a distância entre o que foi pedido e o que um agente de IA entregou, então as contribuições mais úteis vêm do uso real: como essa distância aparece no seu fluxo, um adaptador para o seu agente ou stack, uma regra do gate que pegou (ou deixou passar) alguma coisa.

Quem participa segue o [Código de Conduta](CODE_OF_CONDUCT.md). Problemas de segurança são relatados em particular, como diz o [SECURITY.md](SECURITY.md), nunca numa issue pública.

## Como ajudar

- **Conte o que aconteceu.** Um [relato de bug](https://github.com/srnakyo/lastro/issues/new?template=bug.yml) com o comando, o que você esperava e o que veio. A saída do `lastro doctor` ajuda.
- **Proponha uma mudança.** Um [pedido de funcionalidade](https://github.com/srnakyo/lastro/issues/new?template=feature.yml) que começa pelo problema, não pela solução. Ideias maiores começam nas [Discussions](https://github.com/srnakyo/lastro/discussions).
- **Pegue uma issue.** As marcadas [good first issue](https://github.com/srnakyo/lastro/labels/good%20first%20issue) são pequenas e explicadas; as [help wanted](https://github.com/srnakyo/lastro/labels/help%20wanted) pedem alguém que conheça a área.
- **Crie um adaptador.** Agentes e sistemas de CI encontram o Lastro pelo `lastro setup`, pelo endpoint MCP e pelo executor de hooks (`lastro hook`). Um adaptador para um agente que ainda não está lá é bem-vindo.

## Preparando o ambiente

Você precisa de [Bun](https://bun.sh) 1.4, Node 22 ou mais novo e Postgres 16 (`docker compose -f docker/compose.dev.yml up -d` sobe um).

```bash
bun install
cp .env.example .env                      # aponte LASTRO_DATABASE_URL e LASTRO_TEST_DATABASE_URL para o seu Postgres
(cd packages/database && bunx prisma migrate deploy && bunx prisma generate)
(cd apps/web && bun run dev)              # http://localhost:4317
bun scripts/seed-dev.ts                   # dev@lastro.local / lastro-dev-password, com projetos de demonstração
```

O [README](../../README.pt-BR.md#desenvolvimento) lista as pastas. O [PRD](prd/README.md) explica o produto e o [ROADMAP](../../ROADMAP.md), as decisões e a fase em andamento: leia antes de uma mudança grande.

## Como o código é escrito

- **Uma responsabilidade por arquivo e por função.** A lógica de domínio fica em `packages/core`, os contratos em `packages/shared`, nunca dentro de rotas ou componentes. Antes de acrescentar a um arquivo que já está grande, divida primeiro, sem mudar comportamento.
- **Toda operação de serviço do core recebe primeiro o id do projeto (ou do workspace)** e filtra por ele.
- **Os testes vêm com o código:** unitários para lógica pura, de integração contra o banco `lastro_test`, Playwright para telas. Mudança sem teste não está pronta.
- **Nada de `alert`, `confirm` ou `prompt`** no painel: confirmações usam um Dialog do shadcn, erros aparecem na tela ou num toast. As telas são conferidas no tema claro, no escuro e na largura de celular.
- **A documentação é bilíngue:** o inglês em `docs/` é o canônico, o português fica em `docs/pt-BR/`, e os dois READMEs mudam juntos. Chaves e identificadores são sempre em inglês.
- **Nenhum dado, nome ou marca de cliente** no repositório: os exemplos usam projetos inventados, como `shop-demo`.
- **O `bun audit` não acusa nada.** Um alerta numa dependência é corrigido na mesma mudança.

O Lastro é construído com o Lastro: [`.lastro/`](../../.lastro) guarda os requisitos dele, e o gate do CI confere. Uma mudança de comportamento vem com o requisito dela (`.lastro/requirements/REQ-XXXXX.yml`, códigos em base32 de Crockford, então sem I, L, O nem U) e as ligações dos critérios com os testes em `scripts/dogfood/links.ts`.

## Antes de abrir um pull request

```bash
bun run lint && bun run typecheck && bun audit
bun run test                              # unitários e de integração
bunx playwright test                      # telas, com o servidor de desenvolvimento rodando
(cd packages/cli && bun run build) && node packages/cli/dist/lastro.js gate --ci
```

- Escreva no título e na descrição o que a mudança faz para quem usa o Lastro, em palavras simples. As mensagens de commit seguem o mesmo estilo: uma frase que diz o que o Lastro faz agora.
- Acrescente uma linha em `## [Unreleased]` no [CHANGELOG](../../CHANGELOG.md) quando quem usa vai notar a mudança.
- Um pull request trata de um assunto. Refatoração e funcionalidade vão em pull requests separados.
- Contribuições feitas com IA são bem-vindas: o [AGENTS.md](../../AGENTS.md) passa ao seu agente as mesmas regras. Você responde por cada linha que envia.

## Versões

A CLI, o servidor e o plugin têm uma versão só. Um mantenedor roda `bun scripts/release.ts <versão>`, que escreve a versão em todo lugar e data o CHANGELOG, e envia a tag `v<versão>`: o workflow de release publica a CLI no npm, as imagens do servidor no GitHub Container Registry e a release no GitHub.

## Licença

Ao contribuir, você concorda que suas contribuições ficam sob a [Licença MIT](../../LICENSE).
