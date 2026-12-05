# Contributing to Lastro

**English** · [Português](docs/pt-BR/CONTRIBUTING.md)

Thank you for helping. Lastro closes the gap between what was asked for and what an AI agent delivered, so the most useful contributions come from real use: how that gap shows up in your workflow, an adapter for your agent or stack, a gate rule that caught (or missed) something.

Everyone who takes part follows the [Code of Conduct](CODE_OF_CONDUCT.md). Security problems are reported privately, as [SECURITY.md](SECURITY.md) says, never in a public issue.

## Ways to help

- **Tell us what happened.** A [bug report](https://github.com/srnakyo/lastro/issues/new?template=bug.yml) with the command, what you expected and what you got. The output of `lastro doctor` helps.
- **Propose a change.** A [feature request](https://github.com/srnakyo/lastro/issues/new?template=feature.yml) that starts from the problem, not the solution. Larger ideas start in [Discussions](https://github.com/srnakyo/lastro/discussions).
- **Pick an issue.** Issues labelled [good first issue](https://github.com/srnakyo/lastro/labels/good%20first%20issue) are small and explained; [help wanted](https://github.com/srnakyo/lastro/labels/help%20wanted) ones need someone who knows the area.
- **Add an adapter.** Agents and CI systems meet Lastro through `lastro setup`, the MCP endpoint and the hook runner (`lastro hook`). An adapter for an agent that is not there yet is welcome.

## Setting up

You need [Bun](https://bun.sh) 1.4, Node 22 or later and Postgres 16 (`docker compose -f docker/compose.dev.yml up -d` gives you one).

```bash
bun install
cp .env.example .env                      # point LASTRO_DATABASE_URL and LASTRO_TEST_DATABASE_URL at your Postgres
(cd packages/database && bunx prisma migrate deploy && bunx prisma generate)
(cd apps/web && bun run dev)              # http://localhost:4317
bun scripts/seed-dev.ts                   # dev@lastro.local / lastro-dev-password, with demo projects
```

The [README](README.md#development) lists the folders. The [PRD](docs/prd/README.md) explains the product and the [ROADMAP](ROADMAP.md) the decisions and the phase in progress: read them before a large change.

## How the code is written

- **One responsibility per file and per function.** Domain logic lives in `packages/core`, contracts in `packages/shared`, never inside routes or components. Before adding to a file that is already large, split it first, without changing behavior.
- **Every core service operation takes the project (or workspace) id first** and filters by it.
- **Tests come with the code:** unit tests for pure logic, integration tests against the `lastro_test` database, Playwright for screens. A change without tests is not finished.
- **No `alert`, `confirm` or `prompt`** in the dashboard: confirmations use a shadcn Dialog, errors show inline or in a toast. Screens are checked in light, dark and at phone width.
- **Docs are bilingual:** English in `docs/` is canonical, Portuguese in `docs/pt-BR/`, and both READMEs change together. Keys and identifiers are always English.
- **No client data, names or brands** in the repository: examples use made-up projects such as `shop-demo`.
- **`bun audit` reports nothing.** An alert in a dependency is fixed in the same change.

Lastro is built with Lastro: [`.lastro/`](.lastro) holds its own requirements, and the CI gate checks them. A change in behavior comes with its requirement (`.lastro/requirements/REQ-XXXXX.yml`, codes in Crockford base32, so no I, L, O or U) and the links from its criteria to the tests in `scripts/dogfood/links.ts`.

## Before you open a pull request

```bash
bun run lint && bun run typecheck && bun audit
bun run test                              # unit and integration
bunx playwright test                      # screens, with the dev server running
(cd packages/cli && bun run build) && node packages/cli/dist/lastro.js gate --ci
```

- Write what the change does for the person using Lastro in the title and the description, in plain words. Commit messages follow the same style: a sentence that says what Lastro does now.
- Add a line under `## [Unreleased]` in the [CHANGELOG](CHANGELOG.md) when users will notice the change.
- Keep a pull request to one subject. A refactor and a feature go in separate pull requests.
- AI-assisted contributions are welcome: [AGENTS.md](AGENTS.md) gives your agent the same rules. You are responsible for every line you submit.

## Releases

The CLI, the server and the plugin share one version. A maintainer runs `bun scripts/release.ts <version>`, which writes it everywhere and dates the CHANGELOG, then pushes the tag `v<version>`: the release workflow publishes the CLI to npm, the server images to the GitHub Container Registry and the GitHub release.

## License

By contributing, you agree that your contributions are licensed under the [MIT License](LICENSE).
