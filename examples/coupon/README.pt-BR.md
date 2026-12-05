# Exemplo: uma regra de cupom com o Lastro

[English](README.md) · **Português**

Um projeto pequeno com tudo o que o Lastro pede de um trabalho, para ler e para rodar:

- o material de quem pediu: [`.lastro/sources/`](.lastro/sources), um briefing curto sobre cupons;
- dois requisitos que citam o briefing palavra por palavra, com exemplos e critérios: [`.lastro/requirements/`](.lastro/requirements);
- o código ([`src/coupon.ts`](src/coupon.ts)) e um teste por critério, com o nome que o critério diz ([`tests/coupon.test.ts`](tests/coupon.test.ts));
- o fluxo de QA em [`.lastro/lastro.yml`](.lastro/lastro.yml): um cálculo roda os testes unitários, com cobertura.

## Rodar

Precisa do [Bun](https://bun.sh), do Docker e da CLI (`npm install -g @nakyo/lastro`).

1. Suba um servidor do Lastro com dados de demonstração e entre em http://localhost:4317 como `dev@lastro.local` / `lastro-dev-password`:

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/srnakyo/lastro/main/docker/compose.demo.yml
   docker compose -f compose.demo.yml up -d
   ```

2. Copie esta pasta para um repositório só dela e conecte a CLI:

   ```bash
   npx degit srnakyo/lastro/examples/coupon coupon && cd coupon
   git init -q && git add . && git commit -qm "exemplo do cupom"
   lastro login --url http://localhost:4317
   ```

3. Crie o projeto dela no seu servidor a partir do `.lastro/` e prove os dois requisitos:

   ```bash
   lastro init
   lastro verify REQ-CPN01 REQ-CPN02
   ```

O gate fica verde e a execução aparece na página do projeto. Agora quebre a regra em `src/coupon.ts` (tire o `Math.max`) e rode `lastro verify` de novo: o requisito fica vermelho, com o teste que falhou e o critério que ele prova.

## Com um agente

`lastro setup claude` (ou `codex`, `gemini`, `cursor`) conecta o seu agente a este projeto: os hooks, o servidor MCP e os fluxos. Peça uma regra nova, como "um cupom vence depois de 30 dias", e ele registra o requisito com as suas palavras antes de escrever código.
