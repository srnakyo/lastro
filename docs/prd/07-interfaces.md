# 7. Interfaces

Lastro has four entry points into the same core: the CLI for agents, people and scripts, the MCP server for agents, the dashboard for viewing, deciding and generating documentation, and the reports for the requester. The dashboard has its own chapter: [Dashboard, documentation and diagrams](03-dashboard.md).

The first three go through the Lastro server's HTTP API and the same core services. None of them opens the database on its own.

## CLI

### Project

| Command | What it does |
|---|---|
| `lastro login [--url] [--token]` | Connects the machine to the Lastro server: the person authorizes it in the browser (same code on both sides) and the machine keeps an agent token for every project of the workspace, outside the repository. `--token` takes a token made by hand, for CI or a machine without a browser |
| `lastro link [<project>]` | Links the repository to a project on the server and writes its key to `lastro.yml` |
| `lastro init` | Creates the project on the server, links the repository to it and writes the first `.lastro/` with an empty `lastro.yml`, glossary and layout contract, plus the `.gitignore` for the `.out/` folder. In a repository that comes with its own `.lastro/` (a clone, an example) and whose project the server does not have, creates the project from that `.lastro/` |
| `lastro setup claude\|codex\|gemini\|cursor\|git\|github` | Connects an agent, or git and GitHub, to Lastro in this repository: instructions, MCP server, hooks and workflows for each level. Running it again updates only Lastro's part |
| `lastro doctor` | Checks the configuration, schemas, installed hooks and project commands |

### Material intake

| Command | What it does |
|---|---|
| `lastro intake <file or folder>` | Sends the material to the server, which registers the source, stores the binary, extracts the text and splits it into passages with anchors. If a source with the same title already exists, creates the new version with `supersedes` |
| `lastro source diff <SRC> <SRC>` | Difference between two versions, with the affected requirements |
| `lastro source final <SRC>` | Marks the source as final. The latest version counts either way |

Lastro doesn't call an LLM. Breaking the source into atomic requirements is done by the agent via MCP (`lastro_propose_requirements`), and the items start as `captured`.

### Requirements, decisions and questions

| Command | What it does |
|---|---|
| `lastro req new\|edit\|show\|list` | Creates, edits, shows and lists requirements, with filters by state, type and package |
| `lastro req work <REQ>` | Says which requirement you work on (the files you change count for it) and suggests the tests, one line per criterion without one: the level, the folder and the name with the `REQ-XXXXX AC-n` tag that links it |
| `lastro req update <REQ> <file\|-> [--reason "<reason>"]` | Changes the spec from a YAML or JSON patch (criteria as `does`, `shows`, `checks`). After approval it is a revision, kept with the reason |
| `lastro req elsewhere <REQ> <AC> "<check>"` | Writes on the criterion, in one line, what the developer checks outside dev (staging, production). Holds nothing |
| `lastro diagram put <name> --title "…" --file <file.mmd>` | Draws or updates a diagram of the system in Mermaid (architecture, a flow, the data model); `lastro diagram list` and `lastro diagram rm <name>` |
| `lastro pending [PKG]` | Only what hasn't reached `verified`, grouped by reason: missing field, open question, awaiting approval, in implementation, gate red |
| `lastro ask <REQ> "<question>" [--blocks]` | Opens a question |
| `lastro answer <Q> "<answer>" --source <SRC@anchor>` | Records the answer the developer or the requester gave and creates the `client_answer` decision |
| `lastro decide <REQ> "<decision>" --reason "<reason>"` | Records a decision |
| `lastro decision confirm\|merge\|overturn <DEC>` | Confirms a decision, merges it into the one it repeats, or overturns it |
| `lastro approve <REQ\|PKG>` | Approves by hand (Lastro approves by itself on the first verify). Locks nothing: criteria lock when their delivery is merged |
| `lastro unlock <REQ> --reason "<reason>"` | Unlocks a delivered requirement: a revision with the reason, and the requirement goes back to building. Recorded in the audit |
| `lastro drop <REQ> --reason "<reason>"` | Drops the item from scope |

### Verification and delivery

| Command | What it does |
|---|---|
| `lastro start <REQ>` | Moves to `building` and records the branch |
| `lastro verify [REQ\|PKG\|DLV] [--review]` | Runs the flow's automatic stages, under each required condition, and records the evidence. While building, typecheck and lint check only the touched files; `--review` runs everything once |
| `lastro check <REQ> <stage> --pass\|--fail --by <role> --ref "<reference>"` | Signs a manual stage, with where it was approved |
| `lastro gate [--session\|--changed\|--ci\|--pre-push\|--warn] [REQ]` | Evaluates the gate. Exits with code 0 only if it passes. With `--ci` it runs everything again; with `--pre-push` it holds only a push to a merge branch; with `--warn` it says what is red and exits 0 |
| `lastro package new\|close\|show` | Manages delivery rounds |
| `lastro report <PKG> [--format md\|html\|pdf] [--audience client\|dev]` | Item-by-item report |
| `lastro accept <REQ\|PKG> --ref "<reference>"` | Records the requester's acceptance |
| `lastro incident new "<complaint>" --source <SRC@anchor>` | Records an incident and reopens the requirement |
| `lastro incident triage <INC> --triage bug --cause spec_gap --billing courtesy` | Records the triage, cause and billing |

### Deliveries

| Command | What it does |
|---|---|
| `lastro dlv list [--all]` | The deliveries in progress (`--all`: the closed ones too), each with its stage, loop and what it misses |
| `lastro dlv new "<title>" [--goal "<text>"] [--req <REQ>...]` | Starts a delivery for a piece of work asked for |
| `lastro dlv show <DLV>` | The stages, NOW, MISSING and the waves, as the dashboard shows them |
| `lastro dlv script <DLV>` | The test script: each criterion as a step (do, must show), with its checks |
| `lastro dlv answer <DLV> <question> "<answer>"` | Answers a scope question: `problem`, `scope`, `rules`, `trust` or `size` |
| `lastro dlv add\|remove <DLV> <REQ>...` | Adds requirements to the delivery or takes them out |
| `lastro dlv plan <DLV> <REQ,REQ> <REQ>...` | Plans the loop in waves, each a comma-separated list |
| `lastro dlv next <DLV> [--commit <sha>] [--ref <reference>]` | Moves on when the stage is done; after a failure, opens the next loop. At the merge, says where it was merged |
| `lastro dlv back <DLV> --reason "<reason>" [--to <stage>]` | Goes back to an earlier stage; from the build on, a new loop |
| `lastro dlv check <DLV> <REQ> <AC> --pass\|--fail [--note "<text>"] [--via <test>]` | Marks a step of the script in the local test or in production; `--all` marks every step passed |
| `lastro dlv verdict <DLV> --approve\|--changes [--note "<text>"]` | The review's verdict on the loop |
| `lastro dlv critic <DLV> <critic> --running\|--ok\|--changes [--note "<text>"] [--stage <stage>]` | What a critic with a clean context said of a stage; until it says ok, it holds the stage |
| `lastro dlv pr <DLV> <url> --head <sha> [--number <n>] [--mergeable clean\|conflict] [--ci passed\|failed\|pending\|none] [--rollback "<text>"]` | The loop's pull request, sent again when its head, CI or conflicts change |
| `lastro dlv prod start\|end <DLV> [--account <name>] [--url <url>] [--step <REQ:AC>...]` | Starts and ends the automated check in production |

### Server, documentation and export

| Command | What it does |
|---|---|
| `lastro export [--config]` | Writes the project's deterministic snapshot to `.lastro/`, for review in the PR and for the offline gate. A lastro.yml changed in the repository is kept (`--config` writes the server's). Each file names its JSON Schema on its first line, so the editor validates and completes the YAML |
| `lastro autostart ["<command>"] [--cwd <dir>] [--off]` | Remembers how to start a local server: the CLI starts it again when it finds it down |
| `lastro sync` | Sends the runs kept while the server was down |
| `lastro import [<folder>]` | Loads a `.lastro/` snapshot into the server, showing first what will change |
| `lastro mcp` | Bridges the agent's stdio to the server's `/api/mcp` route, with the token |
| `lastro docs build [--format md\|html\|pdf] [--out docs/lastro]` | Generates the project's documentation from the data |
| `lastro token create --name ci` | Creates an API token for CI or for an agent, with a person's token: the security of the account stays with a person. The token is shown only once; the server keeps the hash |

### Output for scripts and agents

Every command takes `--json`: the answer becomes one JSON value on standard output, and an error becomes `{"error": {message, code, exit}}`. Every command ends with a documented exit code: 0 done, 1 the answer is no (a red gate, a refused approval), 2 used wrong, 3 the server refused, 4 the server did not answer, 5 not set up (login, `lastro init` or `lastro link`). The reference of every command is written from the CLI itself: [CLI reference](../cli.md).

The server is not a CLI command. It is the web app, started with Docker (`docker compose -f docker/compose.prod.yml up -d`), and the database migrations run in the `migrate` service before `web` starts.

## MCP server

The MCP server is the JSON-RPC route `/api/mcp` on the Lastro server, with a Bearer token. For agents that only speak stdio, `lastro mcp` bridges to it. The stages of `lastro_verify` run on the agent's machine, through the bridge, which sends the evidence to the server.

It speaks version 2026-07-28 of MCP, where each request names its version and `server/discover` says what the server offers, and the earlier versions through `initialize`. Each tool says whether it only reads, changes the project or removes something, and the ones that return data also return `structuredContent`. Lastro's workflows (start, intake, spec, build, report and triage) are the server's prompts. The [MCP reference](../mcp.md) is written from the server itself.

Tools for the agent. None of them approves, accepts, unlocks or signs off a manual stage.

| Tool | What it is for |
|---|---|
| `lastro_context` | Active package, `approved` and `building` requirements, glossary, invariants, layout contract, recent decisions, open questions |
| `lastro_get_requirement` | The whole requirement, with the quote and the source passage around the anchor |
| `lastro_list` | Requirements by state, type and package |
| `lastro_get_source` | A passage of a source, by anchor |
| `lastro_propose_requirements` | Proposes items from a source. They start as `captured` and need a literal quote |
| `lastro_update_requirement` | Fills in spec fields. Doesn't change the state to `approved`. After approval, with a `reason`: a revision |
| `lastro_record_decision` | Records an assumption or decision (`decided_by: agent`, `status: proposed`) |
| `lastro_ask` | Opens a question for the dev or for the requester |
| `lastro_link_test` | Links a test to an acceptance criterion |
| `lastro_start` | Moves an `approved` requirement to `building` |
| `lastro_verify` | Lastro runs the stages and returns what failed, by stage and condition |
| `lastro_gate_status` | What is still missing for the gate to pass |
| `lastro_submit` | The agent declares it is done. If the gate doesn't pass, the response says what is missing and the end-of-response hook blocks |
| `lastro_pause` | Records a pause with a reason, so the end-of-response hook doesn't block |
| `lastro_triage_incident` | Proposes the triage and cause of an incident; `lastro incident triage` records it |
| `lastro_glossary` | Search for terms and invariants |
| `lastro_deliveries`, `lastro_delivery` | The deliveries in progress, and one delivery with its stages, what it misses, its waves and its script |
| `lastro_delivery_create`, `_answer`, `_items`, `_plan` | Start a delivery, answer its scope, add or remove requirements, plan the waves |
| `lastro_delivery_next`, `_back` | Move on (or open the next loop after a failure), go back with a reason |
| `lastro_delivery_check`, `_verdict` | Mark a step of the script, give the review's verdict |
| `lastro_delivery_critique`, `_pull_request`, `_production` | A critic's verdict on a stage, the loop's pull request, the start and end of the check in production. The OK to merge is not a tool: a person gives it in the dashboard |

MCP resources: `lastro://context`, `lastro://requirements`, `lastro://deliveries`, `lastro://glossary`, each requirement (`lastro://requirements/<code>`) and each open delivery (`lastro://deliveries/<code>`).

## API

The REST API is at `/api/v1`, with a Bearer token. It describes itself in OpenAPI 3.1 at `/api/v1/openapi.json`, with no token, written from the routes and the schemas they validate, and its copy is in the repository at `docs/api/openapi.json`. Every answer names the server's version in the `x-lastro-version` header, and the CLI warns once when the server runs another series. The server also serves `/llms.txt`, Lastro's map for language models.

## Dashboard

The dashboard, the live diagrams and the generated documentation are covered in [Dashboard, documentation and diagrams](03-dashboard.md).

## Reports

| Report | For whom | Content |
|---|---|---|
| Package delivery | The requester | Item by item, in the source's numbering: literal request, status, what was done, what we decided, where to see it, screenshots |
| Awaiting answer | The requester | Only the open questions, each with the passage of the request that prompted it |
| Technical | Dev and reviewer | Evidence per requirement, commands, commits, conditions, locks, incidents and regressions |
| Incidents for the period | Dev | Triage, cause and billing, for the business conversation |

Formats: Markdown, HTML and PDF. The PDF's look is configurable (the developer's logo, colors and cover). The reports are part of the [generated documentation](03-dashboard.md#generated-documentation).

## Material intake

| Source | How it comes in |
|---|---|
| DOCX | Text and images **in the order they appear**, with an anchor per paragraph and per image. An image is never separated from its paragraph |
| PDF | Text by page and block. Pages that are only an image become an artifact with a page anchor |
| Conversation | WhatsApp and Telegram exports (text) and adapters for live sources. Includes the developer's replies, marked as `from: dev`, because they change the meaning of the request. Quoted and forwarded messages keep their link |
| Audio | Transcription through a configurable command (for example, local Whisper). No suggested phrase in the transcription prompt. The source is marked `machine_transcript: true` |
| Video | Timed transcription, plus frames extracted (ffmpeg) at the quoted points |
| Image, screenshot | Becomes an artifact. Can be a `visual_ref` |
| Meeting | Transcription, like audio |

Intake rules:

- Each passage's anchor is stable. A new version of the source doesn't change the anchors of the previous one.
- A source with the same title as another becomes a new version, never a silent replacement.
- Lastro only extracts and stores. Interpreting and confirming are the agent's job, and the developer reviews them in the dashboard.
