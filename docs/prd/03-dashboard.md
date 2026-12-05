# 3. Dashboard, documentation and diagrams

The dashboard is where everything Lastro stores becomes visible and organized:

- what was asked for and where it came from;
- what was tested, under which conditions and with what result;
- what failed and why;
- what is still missing, and who it depends on;
- the project's documentation, generated from that data.

It is the centerpiece of the product. The CLI, the MCP and the hooks feed the data; the dashboard is where people look, decide and generate the documents.

## Where it runs

The dashboard is the Lastro server's web app. The same app serves the HTTP API that the CLI, the MCP server and CI use.

- **Self-hosted.** A Docker image and compose files ready for a single VPS, with no managed services. The database is Postgres (see [Storage](04-domain-model.md#storage)).
- **Many projects.** One server holds every project of a workspace, and everyone's history lives in one place.
- **Sign-in.** Email and password, or GitHub. Each person sees the workspaces they are a member of.
- **A searchable project switcher, with the project in the URL** (`/projects/<key>/...`). A link to a requirement always opens the same project.
- **Tokens.** CI and the CLI write through the API with a project token, created in the dashboard.

## Organization

Everything follows the same hierarchy, from the broadest to the most detailed:

```
Workspace → Project → Package (delivery round) → Requirement → Acceptance criterion → Test → Run → Evidence
```

Every list can be filtered by:

- state and type;
- module;
- condition;
- period and commit;
- who decided.

The global search finds anything by ID, by a passage of the quote or by the test name.

## Pages

| Page | What it shows |
|---|---|
| **Home** | Every project in the workspace, as a table or as cards: coverage, tests run, passed, failed, gate and last run (detailed below) |
| **Deliveries** | The project's home: its deliveries, the ones in progress first (detailed below) |
| **Project overview** | At `/overview`: KPI cards (requirements covered by tests, tests run, passed, failed and pending), the result distribution bar, the latest runs, quality per module, the funnel by state, what holds items back, and the open decisions and questions. "Pending" here is only what hasn't been verified |
| **Requirements** | The filterable list, grouped by package in the requester's numbering. In the detail: the quote side by side with the source passage, the fields, the criteria, each criterion's tests by condition and its check for another environment (`elsewhere`), the evidence by commit, the traceability and QA flow diagrams, each criterion as its script (do, must show, where), the revisions with their reasons, the decisions, the questions, the state history and the actions (approve, unlock a delivered requirement, drop, answer) in dialogs |
| **Tests** | The catalog of every test in the project (detailed below) |
| **Runs** | List and detail of every `lastro verify` and every CI run (detailed below) |
| **Bugs** | Incidents after delivery, with triage, cause and billing (fix, courtesy or quote) |
| **Agents** | Each agent's sessions and the events of each session: tools called, files touched, gate blocks |
| **Diagrams** | The live diagrams of the project, the package and the requirement (see the next section) |
| **Documentation** | Generate, read and download the project's documents (see further below) |
| **Sources** | Upload of documents, conversations, audio and video, with their versions, the difference between them, the quoted passages and the requirements each passage generated |
| **Glossary and design contract** | The terms, the invariants, the allowed components and the reference screens |
| **Settings** | Visual editor for QA flows, conditions and commands (add, remove and reorder stages and conditions), workspace members and tokens |
| **Audit** | The append-only log of every change: who made it, when, through which entry point (dashboard, API, CLI or MCP) and what changed |

### The projects page

The projects page shows every project of the workspace as a table, the default, or as cards, and remembers the choice. It searches by name, key or description, filters by the gate with the count of each, sorts by name, latest run, most pending or least covered, and comes a page at a time.

Each project carries the same numbers as its own overview. They are read for the whole workspace in a few queries, so the page opens as fast with a hundred projects as with one.

### The project opens on its deliveries

The project opens on its deliveries: the ones in progress first, each with where it is now and what it still misses. The delivery page shows the line of stages, NOW and MISSING, the waves, the test script and what happened, and follows the agent live. The stages done once (scope, criteria) sit apart from the ones done again on each loop, with the loop number; each stage shows how much of it is done. Moving on, going back, answering the scope, planning the waves, marking the steps of the script and the review's verdict happen there, in dialogs.

Above the line, the delivery says how far it is as a whole: every stage weighs the same, the stages done count whole and the current one by the share of its conditions met, with the stage it is on of eight. The board's cards show the same number. The scope reads as a ladder of five gates: an answered question closes its gate, the first open one is in question and the ones after it wait for it, and the last gate approves the scope once the delivery moves on.

Each wave says when it starts (with the build, or when the wave before it ends) and how many steps it has, and each of its requirements opens to its criteria, each marked by its tests: passing, in progress (a test red or not run) or no test yet. In the test script, each requirement shows how many of its steps were checked, how long the tests of the steps still ahead took the last time they ran, and OPEN, which opens its screen on the local build.

### What runs now

The projects with an agent at work float as tabs at the bottom right of every screen, the latest at the right and the others stacking to the left. A green dot pulses while the agent works; an amber one says it ended its turn and waits for the person. A tab opens to the project's current delivery (the one that moved last): its stage, how far it is, what it misses, the machine the agent runs on, and links to the delivery and the project. Its cross hides the tab until the agents of that project move again.

An agent counts as at work for 15 minutes after its last sign of life (a prompt, a tool call, a heartbeat at most once a minute) and as waiting for 10 minutes after its turn ends; a session that closes leaves at once. The machines card, on the delivery page, shows each machine heard from in the last 30 minutes: its agent slots in use and free (`LASTRO_AGENT_SLOTS` on that machine, 4 by default), its memory and its load.

### Tests page

- Every test in the project, identified as `file::test name`, with the criteria and requirements it covers.
- The history of results by commit and by condition, with the duration of each run.
- **Flaky tests:** they pass and fail with no change to the code they cover.
- **Orphan tests:** they exist in the project but don't cover any criterion.
- **Criteria without tests:** the list of what still has no way to be verified.

### Runs page

Each run shows:

- who triggered it (dev, agent or CI), the commit and the branch;
- the stages and the conditions, in order, with the result of each one;
- the command that ran, the output, the duration and the exit code;
- the attached screenshots, videos and reports;
- the comparison with the previous run of the same requirement: what started failing and what started passing again.

## Diagrams of the system

Lastro does not guess the architecture from the data: the one who knows the system is the agent that builds it. The agent draws in Mermaid the architecture, the main flows and the data model with `lastro diagram put <name> --title "…" --file <file.mmd>` (on MCP, `lastro_put_diagram`) and keeps them current as the system changes. The dashboard shows them at the top of the Diagrams page, and the export keeps them in `.lastro/diagrams/<name>.yml`, so the diff shows in the PR.

Right below comes the module map: one box per part of the system (the folder its requirements touch, or the document they came from while they have no code yet), with its progress bar and one square per requirement, colored by how far it went.

## Live diagrams

The diagrams are generated from the data, never drawn by hand, so they never go out of date.

- They are written in Mermaid and rendered in the dashboard.
- Clicking an element opens the item.
- The same diagrams go into the generated documentation, as Mermaid and SVG.

### A requirement's QA flow, with the result

Each stage, under each condition, colored by the latest result on the current commit:

```mermaid
flowchart LR
  T[typecheck]:::pass --> U[unit]:::pass
  U --> E1["e2e · dark-theme"]:::fail
  U --> E2["e2e · zoom-125"]:::pass
  E1 --> D[design_contract]:::skip
  E2 --> D
  D --> P["preview · client"]:::manual
  classDef pass fill:#16a34a,color:#fff
  classDef fail fill:#dc2626,color:#fff
  classDef skip fill:#9ca3af,color:#fff
  classDef manual fill:#f59e0b,color:#000
```

Green passed, red failed, gray didn't run because an earlier stage failed, and orange is a manual stage waiting for its signature.

### Traceability

From the source to the evidence, with the gaps highlighted:

```mermaid
flowchart LR
  S["SRC-8M2KD @p3 · item 10"] --> R[REQ-K7Q2M]
  R --> A1[AC-1]
  R --> A2["AC-2 · no test"]:::gap
  A1 --> T1["unit/billing/volume-discount.test.ts"]
  A1 --> T2["e2e/invoices/detail.spec.ts"]
  T1 --> X1["8298399 · passed"]:::pass
  T2 --> X2["8298399 · failed"]:::fail
  classDef pass fill:#16a34a,color:#fff
  classDef fail fill:#dc2626,color:#fff
  classDef gap fill:#fff,stroke:#dc2626,stroke-dasharray:4
```

What shows up as a gap:

- a criterion without a test;
- a test with no run on the current commit;
- a quote that doesn't match the source.

### Package lifecycle

The state diagram of the [lifecycle](05-lifecycle-and-gates.md), with the number of items in each state and the transitions that are blocked.

### Module map

The system's modules, with how many requirements and incidents each one has. It comes from `reach.modules` and from the files in `touches`. It shows where the project breaks the most.

### Timelines

Charts, not diagrams:

- results by commit and by day;
- incidents by package, split by cause (incomplete spec, implementation, regression);
- items reopened by package.

## Generated documentation

`lastro docs build` generates the documentation from the data, never from the agent's memory. The dashboard has the same button.

| Document | Content |
|---|---|
| **Project overview** | Packages, modules, glossary and overall numbers |
| **Requirements** | By module: origin, rule, fields, criteria and state |
| **Business rules and invariants** | The glossary and the invariants, with the tests that protect them |
| **Decisions** | Every decision, with the reason and who decided |
| **Test plan** | The QA flows by type, the conditions and the commands |
| **Test cases** | The catalog, with what each test covers |
| **Quality report** | Indicators, tests run, failures and pending items, by package or by period |
| **Delivery history** | By package: what went in, with the evidence |
| **Client report** | Item by item, in the requester's numbering (see [Packages and the item-by-item report](05-lifecycle-and-gates.md#packages-and-the-item-by-item-report)) |
| **Diagrams** | The live diagrams above, in Mermaid and SVG |

- Formats: Markdown, HTML and PDF.
- The PDF accepts the developer's logo, colors and cover.
- The Markdown files can go into the repository, in `docs/lastro/`, if the project configures it.
- Every document states the commit and the date it was generated from. Generated again in CI, it keeps up with the code.

## Actions in the dashboard

From the dashboard, whoever is signed in can:

- approve a spec;
- confirm, merge or overturn a decision;
- unlock a criterion;
- drop an item from scope;
- answer a question;
- record a preview and a manual stage;
- accept a delivery;
- triage an incident;
- mark a source as final;
- edit the QA flows;
- review what the agent did by itself: each approval, unlock, answer and decision it recorded, with its reason.

These are the same actions as in the CLI, and the agent runs them by itself when the work needs them.

- Every action is a write to the server's API and produces an audit event with who did it, agent or person.
- The change reaches the repository with the next `lastro export`, so the spec is still reviewed in the PR.

## Visual design

- TanStack Start, Router and Query, with Tailwind v4 and shadcn/ui (new-york style).
- Dense and data-first: KPI cards, tables and charts before prose.
- Light and dark theme.
- Works on laptop and phone screens.
- Confirmations through its own dialog, never through the browser's native boxes.
- Diagrams in Mermaid; charts in Recharts.
