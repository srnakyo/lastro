# Example: a coupon rule under Lastro

**English** · [Português](README.pt-BR.md)

A small project with everything Lastro asks of a piece of work, to read and to run:

- the requester's material: [`.lastro/sources/`](.lastro/sources), a short brief about coupons;
- two requirements that quote it word for word, with examples and criteria: [`.lastro/requirements/`](.lastro/requirements);
- the code ([`src/coupon.ts`](src/coupon.ts)) and one test per criterion, named as the criterion says ([`tests/coupon.test.ts`](tests/coupon.test.ts));
- the QA flow in [`.lastro/lastro.yml`](.lastro/lastro.yml): a calculation runs its unit tests, with coverage.

## Run it

You need [Bun](https://bun.sh), Docker and the CLI (`npm install -g @nakyo/lastro`).

1. Start a Lastro server with demo data, and sign in at http://localhost:4317 as `dev@lastro.local` / `lastro-dev-password`:

   ```bash
   curl -fsSLO https://raw.githubusercontent.com/srnakyo/lastro/main/docker/compose.demo.yml
   docker compose -f compose.demo.yml up -d
   ```

2. Copy this folder into a repository of its own and connect the CLI:

   ```bash
   npx degit srnakyo/lastro/examples/coupon coupon && cd coupon
   git init -q && git add . && git commit -qm "coupon example"
   lastro login --url http://localhost:4317
   ```

3. Create its project on your server from its `.lastro/`, then prove both requirements:

   ```bash
   lastro init
   lastro verify REQ-CPN01 REQ-CPN02
   ```

The gate goes green and the run shows on the project's page. Now break the rule in `src/coupon.ts` (take out the `Math.max`) and run `lastro verify` again: the requirement goes red, with the failing test and the criterion it proves.

## With an agent

`lastro setup claude` (or `codex`, `gemini`, `cursor`) connects your agent to this project: its hooks, the MCP server and the workflows. Ask it for a new rule, like "a coupon expires after 30 days", and it records the requirement with your words before writing code.
