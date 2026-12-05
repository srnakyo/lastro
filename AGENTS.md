# Working on Lastro

Instructions for any coding agent (Codex, Claude Code, Gemini CLI, Cursor, Copilot...) and for the people working with one. [CONTRIBUTING.md](CONTRIBUTING.md) is the same for people.

Read [ROADMAP.md](ROADMAP.md) first: it has the decisions, the architecture and the phase you are in. The product is described in the [PRD](docs/prd/README.md).

## Rules

- Build the complete feature of the current phase. No placeholders, no "for now" shortcuts, no screen that is half done.
- One responsibility per file and per function. Domain logic lives in `packages/core`, contracts in `packages/shared`, never inside routes or components.
- Every core service operation receives the project (or workspace) id first and filters by it.
- Tests come with the code: unit tests for pure logic, integration tests against the `lastro_test` database, Playwright for screens. A phase only closes when all of them pass.
- `bun audit` must report nothing. Fix any alert in the same change.
- Confirmations use a shadcn Dialog. Never `alert`, `confirm` or `prompt`.
- Screens are checked in the browser (light, dark, phone width) before they are shown to anyone.
- Docs are bilingual: English in `docs/` is canonical, Portuguese in `docs/pt-BR/`. Keys and identifiers are always English.
- No client data, names or brands in this public repository.
- Update the phase status in ROADMAP.md when a phase closes.

## Commands

```bash
bun install
bun run lint && bun run typecheck && bun audit
bun run test                  # unit and integration, against lastro_test only (bunfig.toml preloads the guard)
bunx playwright test          # screens, with the dev server on :4317
(cd packages/cli && bun run build) && node packages/cli/dist/lastro.js gate --ci
bun scripts/agent-kit.ts      # after changing a workflow or Claude Code's hooks: writes the plugin from them
```

## Where things are

- The workflows every agent gets (start, intake, spec, build, report, triage) and the section `lastro setup` writes are in `packages/shared/src/agent-kit`. The plugin's skills and hooks are generated from them; never edit `packages/adapters/claude-code/skills` or its `hooks.json` by hand.
- Each agent's hooks are translated in `packages/cli/src/hooks/dialects`, and `lastro setup <agent>` writes its files from `packages/cli/src/setup`.
- The MCP server is `apps/web/src/api-lib/mcp`: every tool needs its hints in `tool-hints.ts`.
- Lastro's own requirements are in `.lastro/requirements`, linked to their tests in `scripts/dogfood/links.ts`. Requirement codes are Crockford base32: no I, L, O or U.
