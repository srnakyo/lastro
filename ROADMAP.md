# Lastro roadmap

Lastro is being built as a complete product, not an MVP. The [PRD](docs/prd/README.md) describes the product; this file tracks the build. Update the status of each phase as soon as it closes, and only close a phase after its verification passes.

## Decisions that drive the build

- **Multi-project.** One Lastro server holds every project. The dashboard has a project switcher and the project is part of the URL.
- **Postgres is the source of truth.** The dashboard, the MCP server and the CLI write through the API. `lastro export` writes a deterministic `.lastro/` snapshot into the repository for review in pull requests and for offline gates in CI. `lastro import` loads a `.lastro/` snapshot into the server.
- **The dashboard is the center of the product.** It shows requirements, tests, runs and results, live diagrams of QA flows and traceability, and generates the project documentation.
- **Design:** dense, data-first dashboard. Its structure is KPI cards (requirements covered by tests, tests run, passed, failed, pending), a result distribution bar, latest runs and quality per module. Every screen is reviewed in the browser before it ships.
- **Self-hosted.** Docker images and compose files ready for a single VPS. No managed services required.

## Architecture

bun workspaces and Turborepo: `apps/`, `packages/`, `tooling/`.

| Part | Choice |
|---|---|
| `apps/web` | Dashboard and HTTP API: TanStack Start, Router and Query, Tailwind v4, shadcn/ui (new-york), recharts, Mermaid |
| Auth | better-auth (email and password, GitHub). API and MCP tokens stored as SHA-256 hashes with a visible prefix |
| `packages/database` | Prisma 7 (pg driver adapter, relation joins) and Postgres 16, versioned migrations, `uuid(7)` ids, append-only audit table enforced by a trigger |
| `packages/core` | Domain services, one folder per domain, every operation scoped by project |
| `packages/shared` | zod contracts shared by the API, CLI, MCP and the export format |
| `packages/cli` | The `lastro` command on npm. Talks to the API with a token, never to the database |
| `packages/runner` | Runs project commands per condition, reads JUnit and SARIF, builds and uploads evidence |
| `packages/intake` | Source extractors: DOCX with images in order, PDF, chat exports, audio and video through external commands |
| `packages/docs` | Document and diagram generators: Markdown, HTML, PDF |
| `packages/adapters` | Claude Code plugin (hooks, skills), git `pre-push`, GitHub Action, Claude Ship templates |
| MCP | JSON-RPC route `/api/mcp` with a Bearer token. `lastro mcp` bridges stdio to it |
| Tests | `bun test` for unit and integration (against a `lastro_test` database), Playwright for the real screens |
| TypeScript | 6.0: typescript-eslint does not support TypeScript 7 yet |
| Docker | `docker/compose.dev.yml`, `docker/compose.prod.yml` (web, migrate, postgres) |

### Data model

| Area | Models |
|---|---|
| Access | `Workspace`, `Membership`, better-auth tables, `ApiToken` |
| Project | `Project` (key, name, repository, language, configuration) |
| Sources | `Source`, `SourceVersion`, `Passage` |
| Spec | `Package`, `Requirement`, `RequirementRevision`, `Citation`, `Criterion`, `CriterionTest`, `Decision`, `Question`, `Incident` |
| Deliveries | `Delivery`, `DeliveryAnswer`, `DeliveryItem`, `DeliveryCheck`, `DeliveryEvent` |
| Quality | `GlossaryTerm`, `Invariant`, `DesignContract` |
| Execution | `Test`, `Run`, `RunStage`, `TestResult`, `Finding`, `Artifact` |
| History | `StateEvent`, `AgentSession`, `AgentEvent`, `AuditEvent`, `DocBuild` |

## Dashboard screens

| Screen | Content |
|---|---|
| Home (the projects page) | Every project of the workspace as a table (the default) or cards, the choice kept: coverage, tests run, passed, failed, gate, last run; searched by name, key or description, filtered by gate with the count of each, sorted, a page at a time |
| Deliveries (the project's home) | The deliveries in progress first, each with its loop, its line of stages, NOW and MISSING; a delivery's page with the stages once and per loop, NOW and MISSING with the moves, the waves, the test script to mark, the review and what happened, live |
| Project overview (`/overview`) | KPI cards, result distribution, latest runs, quality per module, state funnel, what holds items back, decisions and questions |
| Requirements | Filterable list. Detail with the quote next to its source, fields, criteria as scripts, revisions, tests per condition, evidence per commit, traceability and QA flow diagrams, human actions in dialogs |
| Tests | Catalog with history, flaky and orphan tests, criteria without tests |
| Runs | List and detail: stages per condition, output, screenshots, comparison with the previous run |
| Bugs | Incidents with triage, cause and billing |
| Agents | Sessions and events of each agent |
| Diagrams | QA flow, traceability, lifecycle, module map |
| Documentation | Generate, read and download every document |
| Sources | Upload, versions, diff, quoted passages |
| Glossary, design contract | Terms, invariants, allowed components and reference screens |
| Settings | Visual editor for QA flows, conditions and commands; members; tokens |
| Audit | Append-only log of every change |

## Phases

| # | Phase | Status |
|---|---|---|
| 0 | Preparation: design plugins enabled, rejected first implementation moved out of the repository, this roadmap | done |
| 1 | Foundation: bun, turbo, `tooling/`; Prisma schema and migrations; `packages/shared`; `packages/core` with integration tests; PRD and `.lastro/` updated to these decisions | done |
| 2 | Dashboard base: auth, workspace, projects and switcher, shell, design system, home; `lastro import` of this repository's `.lastro/` | done |
| 3 | Full spec: sources and intake, requirements, decisions, questions, incidents, packages, lifecycle, blockers, human actions; `lastro export` | done |
| 4 | API, CLI and MCP: tokens; `init`, `login`, `link`, `intake`, `req`, `ask`, `decide`, `pending`, `export`, `import`, `mcp`; `/api/mcp` | done |
| 5 | Verification: runner, conditions, JUnit and SARIF; `verify` and `gate`; stale evidence and locks; Tests and Runs screens; overview charts; QA flow diagrams | done |
| 6 | Documentation: every document in md, html and pdf; Documentation screen | done |
| 7 | Enforcement: Claude Code plugin, `pre-push`, GitHub Action, Claude Ship templates | done |
| 8 | Advanced dashboard: Agents, Audit, module map, timelines, visual flow editor | done |
| 9 | Distribution: Docker image and production compose, npm package, README in English and Portuguese with real screenshots | done |
| 10 | Dogfood: Lastro tracks itself on its own server, tests linked to criteria, gate in CI | done: every criterion of Lastro's 26 requirements is linked to tests, `lastro gate --ci` runs in CI and a dry run of the full flow passes; Lastro approved them by itself once every criterion had its tests (phase 11) |
| 11 | Automatic by default and test quality: Lastro approves and locks what is ready (review mode keeps a person's approval); test levels per type (unit, integration, Playwright), red before green, the requester's numbers in the tests, coverage of the touched files from LCOV; Settings, requirement page and `lastro init` template | done: Lastro's own project runs these rules (see below) |
| 12 | Connecting a terminal: `lastro login` authorized in the browser (same code on both sides) gives the machine an agent token for every project of the workspace; the CLI keeps one login per server plus tokens made for one project, and picks the token of the folder's project; Workspace settings (tokens for every project, members) one click from the projects page; the guide explains it | done: CLI 0.2.0 |
| 13 | The AI sets a project up: "let's use Lastro" runs `/lastro:start`, `lastro init` creates the project with the strict start, the agent sets up and tightens the QA configuration (loosening a rule stays a person's), the dashboard creates projects with the same start, and an unlinked folder gets a hint at session start | done: CLI 0.3.0 |
| 14 | Work as it happens: changing a requirement is a revision with its reason, never an unlock, and only the merge of its delivery locks it; red first counts from approval and is advice by default; while building, typecheck and lint check the touched files and a red gate warns (it holds the review, the merge and a push to a merge branch); `lastro verify --review` runs everything once; tests named after their criterion link and run by name; the export keeps a local lastro.yml; the CLI keeps working with the server down (last plan, runs kept and sent later, local server started again); criteria written as a script (does, shows, checks) say the test to write | done: CLI 0.17.0 |
| 15 | Deliveries and the trail: a delivery follows the work through scope, criteria, plan in waves, build, local test, review, merge and production, loop by loop, with each stage's conditions; the agent moves it (`lastro dlv`, `lastro_delivery_*`) and its session context lists them; the project opens on its deliveries and each has its page, live | done: six requirements of Lastro's own (REQ-R3V1S, REQ-F4ST2, REQ-W0RK4, REQ-S8CR1, REQ-D3PV1, REQ-B0ARD) linked to their tests |
| 16 | The projects page: a table by default or cards (the choice kept in a cookie), everything clickable with the hand cursor, search by name, key or description with accents ignored, the gate filter with the count of each over the search, sorting by name, latest run, most pending or least covered, and pages whose size can be picked, all in the address; every project's numbers read for the whole workspace in four queries, the same as its overview | done: REQ-PR0J5 linked to its tests |
| 17 | A delivery in depth and what runs now: overall progress on the page and the board, the scope as a ladder of gates, waves with when they start and each criterion marked by its tests, the script with how long the steps ahead take and OPEN at the screen (`app.local_url`); critics that hold a stage until ok (`lastro dlv critic`); the merge with the pull request at the head reviewed, clean, CI green and a person's OK for that SHA, given only in the dashboard (`lastro dlv pr`); the check in production live (`lastro dlv prod`); the projects running now as tabs at the bottom right of every screen, from the prompt, heartbeat and session end hooks, with the machines and their agent slots | done: REQ-DPTH2 and REQ-RNW0K linked to their tests, CLI 0.18.0, plugin 0.2.0 |
| 18 | Useful to every agent and to the community: one version for the CLI, the server, the plugin and the MCP Registry entry, said on every API answer, released from a tag to npm, the GitHub Container Registry and the MCP Registry, and `docker/compose.prod.yml` on the published images; `lastro setup` for Claude Code, Codex, Gemini CLI and Cursor with the same hooks and workflows; the MCP server on protocol 2026-07-28 with annotated tools, structured results, resources and prompts; OpenAPI for /api/v1, `--json` and documented exit codes on every command, generated CLI and MCP references, llms.txt, a schema line atop every export file; a demo in one `docker compose` and `examples/coupon`; contributing, conduct and security policies, issue and PR templates, Dependabot security updates, CodeQL and Scorecard | done: REQ-VRSN1, REQ-AGNT5, REQ-MCP7S, REQ-APD0C, REQ-JS0N2, REQ-XMP1E and REQ-SCHM3 linked to their tests; CLI, server and plugin 0.19.0 |

## What the dogfood found

Auditing Lastro's own 26 requirements against the code found that none was built exactly as specified (23 partial, 3 missing). Every gap was fixed or, where the build reads the spec differently, recorded as a proposed decision in `.lastro/decisions/` for a person to confirm or overturn. A dry run of `lastro gate --ci` on this repository then found two gate bugs (suppressed SARIF results counted as errors; a test skipped under one condition hid its pass under another), also fixed.

## Lastro under its own test rules

- **Levels:** formats need a unit test, storage and behaviour an integration test (through the services, on a real Postgres), screens a Playwright test in light theme, dark theme and phone width. The diagrams and the run comparison got the Playwright tests they lacked, and the quote check an integration test.
- **The requester's numbers:** every number in the examples of the 26 requirements is in their tests. Writing them found three cases no test used (item 14, 5 warnings, 15 specified), now tested.
- **Coverage:** every function and at least 90% of the lines of the files each behaviour, format and storage requirement touches (`scripts/dogfood/touches.ts`) run in the unit and integration suite. The CLI commands are left out of the coverage only: the CLI tests run the real CLI in a child process, which the coverage tool does not follow.
- **Red before green:** on from this phase. Criteria approved before it are not asked to have failed first; the export keeps each approval's date so an import does not reset it. From phase 14 it counts from approval, not from a lock.
- **What it found:** Bun's LCOV has no function names, so the function rule read every file as fully covered (now it reads the totals and names the lines not run); two criteria were linked to tests that had been renamed, so they never ran (the dogfood now refuses a link to a test name its file does not have); and re-sending the same tests in another order reset the lock (a criterion's tests now compare as a set, as its lock hash does).
- **What phase 14's gate found:** a criterion that shows on a screen in a behaviour requirement had its browser test linked but never run, because the browser tests ran only in the screen types' flow (the test commands now name their files and level, so a type's flow can carry them at no cost to a requirement without such tests, and new projects put them in the global flow); a test in a `describe` reaches JUnit with the describe's title in its name, so a link without it never met its result; Bun's fetch reports a refused connection as an `Error` with code `ConnectionRefused`, which the CLI did not take as a server down; and the home ranked every test result of every project on each visit (each test now keeps its latest result: 1.2 s to 0.2 s on a project with 500 thousand results).

## Verification in every phase

- `bun test`, typecheck and lint pass.
- `bun audit` reports nothing.
- Screens: Playwright on the real flow (sign in, pick a project, every page, every dialog) in light theme, dark theme and phone width, with screenshots reviewed before anything is shown.
- At the end: `docker compose -f docker/compose.prod.yml up` starts clean, and this repository's CI runs `lastro gate`.
