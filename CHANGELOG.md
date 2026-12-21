# Changelog

Every release of Lastro: the `lastro` CLI (`@nakyo/lastro` on npm), the server with its API and MCP endpoint (`ghcr.io/srnakyo/lastro`) and the Claude Code plugin ship together under one version. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the versions follow [Semantic Versioning](https://semver.org/): while the major is 0, a new minor may change the API, so the CLI and the server of the same minor go together.

## [Unreleased]

## [0.19.3] - 2026-12-21

### Fixed

- The regression test of an incident counts for its requirement again. The gate always asks for it, but since the fast verify (0.15.0) the verify plan carried only the tests linked to criteria, so the runner left the regression test out of the requirement's results and the gate said "not run" even when it had run and passed. The plan now lists it with the requirement's tests and its file with their files.

## [0.19.2] - 2026-12-06

### Fixed

- A failing test's message keeps its line breaks. Bun writes them as `&#10;` in its JUnit report, and Lastro showed them like that. The terminal now prints the message on one line, with what was expected next to the assertion.
- When one command runs the tests of several requirements, each requirement's stage shows its own tests. Before, the first requirement showed them all, another one's failure included, and the others showed none.
- "Since the previous run" leaves out a test that only other requirements link, and says "compared with the previous run of this commit" when both runs are of the same commit.
- On a run's page, a long output or command stays in its column instead of running under the cards on the right, and a test's message keeps its lines.
- `examples/coupon` runs only each requirement's tests, so its verify no longer warns about its own configuration. The demo store's runs show their commands as the runner fills them.
- The page that authorizes a terminal says what stays with a person: tokens, members, loosening a test rule and the OK to merge. The empty projects page points to `lastro init`.

## [0.19.1] - 2026-12-05

### Fixed

- A release waits until npm serves the new version before it registers it in the MCP Registry.
- The demo leaves Lastro's own project out. Its tests run in this repository and never in the demo, so there it showed 48 requirements that nobody had verified.

## [0.19.0] - 2026-12-05

### Added

- One version for the CLI, the server, its MCP endpoint and the plugin. Every API answer carries it (`x-lastro-version`), and the CLI says once when the server runs another series.
- Releases from a tag: the CLI on npm with provenance, the server images on the GitHub Container Registry for amd64 and arm64 with their SBOM and provenance, and a GitHub release with these notes.
- `docker/compose.prod.yml` runs the published images: no clone and no build to host Lastro. `docker/compose.build.yml` builds from the source.
- `docker/compose.demo.yml`: Lastro with demo data in one command, and `examples/coupon`, a small project to try the CLI and an agent on.
- `lastro setup <claude|codex|gemini|cursor|git|github>`: each agent's instructions, MCP server, hooks and workflows, merged with what is there. Codex, Gemini CLI and Cursor get the same guard, touched files and gate as Claude Code, through `lastro hook <event> --agent <agent>`.
- The MCP server speaks protocol 2026-07-28 next to the earlier versions; its tools carry titles and annotations (read-only, destructive, idempotent) and structured results, and it offers resources (the context, requirements, deliveries, glossary) and the six workflows as prompts. It is listed in the MCP Registry as `io.github.srnakyo/lastro`.
- `--json` on every command, one JSON value on stdout, and the same exit codes everywhere: 0 done, 1 no, 2 usage, 3 refused, 4 offline, 5 not set up.
- The REST API describes itself in OpenAPI 3.1 at `/api/v1/openapi.json`; the server serves `/llms.txt`.
- References written from the code: `docs/cli.md` and `docs/mcp.md`, in English and Portuguese.
- Every `.lastro/` file names its JSON Schema on its first line, for the editor.
- `lastro init` in a repository that came with its `.lastro/` creates its project on this server from it.
- Contributing guide, code of conduct, security policy, issue and pull request templates, `AGENTS.md`, Dependabot security updates, CodeQL and OpenSSF Scorecard.

### Changed

- Bun 1.4.5 builds and tests Lastro, and the server image runs on Node 26. The dependencies are on their latest minor versions. TypeScript stays on 6.0 until typescript-eslint supports 7.

### Fixed

- The CLI tests read a child process's output through Node's child process: reading Bun's pipes after a quick exit failed now and then with `EBADF`.
- A shell command's changes reach the post-tool hook in Claude Code too, so the files it changed count for the requirement.
- The guide and the access tokens show `lastro login --url` with the server's address with no hydration error when the page is opened by its address.
- Documents with no diagram and no PDF are built without starting a browser.
- A hook waits at most 3 seconds for the server to take an agent event: a slow server no longer holds the agent's tool call.
- A whole suite that ends with an error no longer fails a requirement for its screen tests, which that suite never runs: it answers for the tests at the levels no other command runs.

## [0.18.0] - 2026-12-04

### Added

- A delivery in depth: overall progress, the scope as a ladder of gates, waves with when they start and each criterion marked by its tests, the test script with how long the steps ahead take and OPEN at the screen (`app.local_url`).
- Critics that hold a stage until they say ok (`lastro dlv critic`), the merge with the pull request at the head reviewed and a person's OK for that SHA (`lastro dlv pr`), and the check in production live (`lastro dlv prod`).
- The projects running now float as tabs at the bottom right of every screen, from the prompt, heartbeat and session end hooks, with the machines and their agent slots.

## [0.17.0] - 2026-12-04

### Added

- Deliveries: scope, criteria, plan in waves, build, local test, review, merge and production, loop by loop, moved by `lastro dlv` and the `lastro_delivery_*` tools; the project opens on them.
- The projects page searches, filters by gate, sorts and pages, as a table or cards.

### Changed

- Changing a requirement is a revision with its reason; only the merge of its delivery locks it. While building, checks run on the touched files and a red gate warns.

## [0.16.1] - 2026-11-30

### Fixed

- Test names a reporter escaped twice meet their links.

## [0.16.0] - 2026-11-30

### Added

- `lastro verify` with no requirement proves what changed, as one block.

## [0.15.0] - 2026-11-30

### Changed

- A fast verify: only the requirements' tests, the slow ones left out, nothing run again that did not change, coverage only when it counts, touched files per agent.

## [0.14.0] - 2026-11-30

### Added

- `lastro_verify` takes several requirements, and the calls of a session share one run.

## [0.13.0] - 2026-11-30

### Added

- A batch verify retries alone what failed, and the failures of any run show from the CLI.

## [0.12.0] - 2026-11-30

### Changed

- The application first: test rigor becomes suggestions unless `tests.strict`, and only the current requirement holds the stop.

## [0.11.2] - 2026-11-30

### Fixed

- Saving a system diagram works on the server, and the CLI fails on an answer that is not the API.

## [0.11.1] - 2026-11-30

### Changed

- A failing test takes its verified requirement back, and a proof counts a test that did not build.

## [0.11.0] - 2026-11-30

### Added

- The tests page by pages, implementation progress, real modules and diagrams of the system.

## [0.10.2] - 2026-11-29

### Changed

- A verify runs only its requirements' tests; coverage remembers unchanged files.

## [0.10.1] - 2026-11-29

### Added

- Start a free specified requirement, and lift an overturned decision's hold by naming its replacement.

## [0.10.0] - 2026-11-29

### Changed

- Nothing waits for a person: the agent does the whole work, with its reason, and the audit keeps who did what.

## [0.8.1] - 2026-11-29

### Changed

- `--said` shows in every command's help.

## [0.8.0] - 2026-11-29

### Added

- A person's action the person asks for in the chat is done by the agent, as theirs.

## [0.7.2] - 2026-11-29

### Fixed

- The edit guard lets an agent read a human command's help.

## [0.7.1] - 2026-11-29

### Changed

- A toolbox at session start, one block per gate, and less noise.

## [0.7.0] - 2026-11-29

### Added

- Verify a batch of requirements in one run, and prove a requirement's red in one command.

## [0.6.3] - 2026-11-28

### Fixed

- The Stop hook waits for a running verify and does not repeat a gate it already let go.

## [0.6.2] - 2026-11-28

### Added

- `lastro req unlink-test`: take a test that never passed off a criterion.

## [0.6.1] - 2026-11-28

### Changed

- A proof run keeps only its criterion's tests and is never anyone's evidence.

## [0.6.0] - 2026-11-28

### Changed

- A seal covers each test's own lines, not its whole file.

## [0.5.1] - 2026-11-28

### Added

- `lastro req prove --without`: take the behavior's files out on this commit.

## [0.5.0] - 2026-11-28

### Added

- `lastro req prove`: the red of tests written with their code, from the commit before it.

## [0.4.1] - 2026-11-28

### Changed

- The end-of-turn gate message is short: shared items once, each requirement's own items capped.

## [0.4.0] - 2026-11-27

### Added

- Verify only what a requirement needs, tests link themselves, and the requirement in progress is inferred.

## [0.3.3] - 2026-11-27

### Fixed

- A test file that only grew keeps its seal, and a requirement's touched files can be replaced.

## [0.3.2] - 2026-11-27

### Fixed

- Nothing that needs a person blocks the agent's flow by accident.

## [0.3.1] - 2026-11-27

### Added

- Touched files from git at the end of each turn, and one more test on a locked criterion.

## [0.3.0] - 2026-11-27

### Added

- The AI sets a project up: `lastro init` creates it, the agent configures QA, and only a person loosens it.

## [0.2.0] - 2026-11-27

### Added

- `lastro login` in the browser, one login per machine, and workspace settings.

## [0.1.0] - 2026-11-25

### Added

- The full spec, the API, the CLI and the MCP server, the runner and the gate.

[Unreleased]: https://github.com/srnakyo/lastro/commits/main
